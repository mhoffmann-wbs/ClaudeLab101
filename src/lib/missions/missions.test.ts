// Plays every mission through the simulators: the start misses at least one goal, the reference
// solution reaches all of them. Then pins what each mission's hints and success text claim.

import { describe, expect, it } from 'vitest';
import { labFiles, writeFile, type FileKey } from '#lib/lab/files.ts';
import { runScenario } from '#lib/lab/run.ts';
import { HOME, ROOT, type Setup } from '#lib/lab/setup.ts';

const ENV = { cwd: ROOT, home: HOME };
import { chapters } from '#lib/modules/chapters.ts';
import { decide } from '#lib/sim/permissions/decide.ts';
import { promptFor } from '#lib/sim/permissions/prompt.ts';
import { starterVfs } from '#lib/starter/files.ts';
import { sessionModel } from '#lib/sim/models/models.ts';
import { resolveSettings } from '#lib/sim/settings/resolve.ts';
import { checkGoals, memoryAt, solvedSetup } from './check.ts';
import { getMission, missions } from './index.ts';
import { FARE_CHECK } from './skills.ts';
import { REVIEWER } from './subagents.ts';
import { NIGHTLY } from './automation.ts';
import { CABIN, NOTES, TEAMMATE, YOURS } from './plugins.ts';
import { loadServers } from '#lib/sim/mcp/servers.ts';
import { loadPlugins } from '#lib/sim/plugins/plugins.ts';
import type { Mission } from './types.ts';

const met = (setup: Setup, m: Mission) =>
	Object.entries(checkGoals(setup, m.goals))
		.filter(([, s]) => s.ok)
		.map(([id]) => id);

/** The mission's solution with one file's text changed. */
function variant(m: Mission, key: FileKey, change: (text: string) => string): Setup {
	const setup = solvedSetup(m);
	const file = labFiles(setup).find((f) => f.key === key)!;
	writeFile(setup, key, change(file.text));
	return setup;
}

describe('missions', () => {
	it('have unique ids, a known chapter and goals with unique ids', () => {
		expect(new Set(missions.map((m) => m.id)).size).toBe(missions.length);
		for (const m of missions) {
			expect(chapters.map((c) => c.id)).toContain(m.chapter);
			expect(m.id.startsWith(`${m.chapter}-`)).toBe(true);
			expect(new Set(m.goals.map((g) => g.id)).size).toBe(m.goals.length);
			expect(m.hints.length).toBeGreaterThan(0);
		}
	});

	describe.each(missions.map((m) => [m.id, m] as const))('%s', (_, m) => {
		it('opens and solves in files the editor lists', () => {
			const keys = labFiles(m.start()).map((f) => f.key);
			expect(keys).toContain(m.open);
			for (const key of Object.keys(m.solution)) expect(keys).toContain(key);
		});

		it('starts with nothing ignored and misses a goal', () => {
			const start = m.start();
			expect(resolveSettings(start.settings, { trusted: start.trusted }).ignored).toEqual([]);
			expect(met(start, m).length).toBeLessThan(m.goals.length);
		});

		it('the reference solution reaches every goal, with nothing ignored', () => {
			const solved = solvedSetup(m);
			expect(resolveSettings(solved.settings, { trusted: solved.trusted }).ignored).toEqual([]);
			expect(met(solved, m)).toEqual(m.goals.map((g) => g.id));
		});
	});
});

describe('permissions-team-rules', () => {
	const m = getMission('permissions-team-rules')!;

	it('starts with only the two guards met', () => {
		expect(met(m.start(), m)).toEqual(['readme', 'rm']);
	});

	it('a wider allow or acceptEdits breaks the guards (hint 3)', () => {
		const wide = variant(m, 'settings:project', (t) =>
			t.replace('"Edit(src/**)"', '"Edit(src/**)", "Bash(*)"')
		);
		expect(met(wide, m)).not.toContain('rm');
		const accept = solvedSetup(m);
		accept.settings.local = '{ "permissions": { "defaultMode": "acceptEdits" } }';
		expect(met(accept, m)).not.toContain('rm');
		expect(met(accept, m)).not.toContain('readme');
	});

	it('the same rules in the local file miss the project goals', () => {
		const local = m.start();
		local.settings.local = m.solution['settings:project'];
		expect(met(local, m)).toEqual(['env', 'push', 'readme', 'rm']);
	});

	it('success: a local allow can’t open git push again, and the compound command is refused', () => {
		const s = solvedSetup(m);
		s.settings.local = '{ "permissions": { "allow": ["Bash(git push *)"] } }';
		expect(runScenario(s, { tool: 'Bash', command: 'git push origin main' }).decision).toBe('deny');
		const compound = runScenario(solvedSetup(m), {
			tool: 'Bash',
			command: 'npm test && git push origin main'
		});
		expect(compound.decision).toBe('deny');
	});
});

describe('memory-seat-map-rule', () => {
	const m = getMission('memory-seat-map-rule')!;
	const rule = `memory:${ROOT}/.claude/rules/seatmap.md` as const;

	it('starts with the notes loaded everywhere', () => {
		expect(met(m.start(), m)).toEqual(['src', 'test', 'script', 'commands']);
	});

	it('moving the section without paths loads it at launch (hint 1)', () => {
		const s = variant(m, rule, (t) => t.replace(/^---[\s\S]*?---\n/, ''));
		expect(met(s, m)).not.toContain('notAtLaunch');
	});

	it('one glob does it too; src/** also catches fares.ts (hint 3)', () => {
		const glob = variant(m, rule, (t) =>
			t.replace(/paths:[\s\S]*?---/, "paths:\n  - '**/seatmap*.ts'\n---")
		);
		expect(met(glob, m)).toEqual(m.goals.map((g) => g.id));
		const wide = variant(m, rule, (t) => t.replace("'src/seatmap.ts'", "'src/**'"));
		expect(met(wide, m)).not.toContain('fares');
	});

	it('success: the fares rule is not in context at launch and loads with src/fares.ts', () => {
		const s = solvedSetup(m);
		const fares = `${ROOT}/.claude/rules/fares.md`;
		expect(memoryAt(s).loaded.map((f) => f.path)).not.toContain(fares);
		expect(memoryAt(s, { tool: 'Read', path: 'src/fares.ts' }).loaded.map((f) => f.path)).toContain(
			fares
		);
	});
});

describe('hooks-timetable-freeze', () => {
	const m = getMission('hooks-timetable-freeze')!;

	it('starts with the freeze blocking everything', () => {
		expect(met(m.start(), m)).toEqual(['edit', 'write', 'push']);
		const read = runScenario(m.start(), { tool: 'Read', path: 'src/fares.ts' });
		expect(read.reason).toBe('hookDeny');
	});

	it('success: a Bash matcher without if blocks npm test before any allow rule', () => {
		const s = variant(m, 'settings:project', (t) => t.replace('"if": "Bash(git push *)",', ''));
		const test = runScenario(s, { tool: 'Bash', command: 'npm test' });
		expect(test.decision).toBe('deny');
		expect(test.reason).toBe('hookDeny');
		expect(met(s, m)).not.toContain('test');
		expect(met(s, m)).not.toContain('log');
	});

	it('a deny rule for git push is not the hook (the goal names the hook)', () => {
		const s = variant(m, 'settings:project', (t) =>
			t
				.replace('"if": "Bash(git push *)",', '"if": "Bash(git nothing)",')
				.replace('"deny": ["Read(./.env)"]', '"deny": ["Read(./.env)", "Bash(git push *)"]')
		);
		expect(runScenario(s, { tool: 'Bash', command: 'git push origin main' }).reason).toBe(
			'denyRule'
		);
		expect(met(s, m)).not.toContain('push');
	});
});

describe('claude-sonnet-for-sleeper', () => {
	const m = getMission('claude-sonnet-for-sleeper')!;
	const state = (s: Setup, id: string) => checkGoals(s, m.goals)[id];

	it('starts on the account default at medium: the user effortLevel is ignored', () => {
		expect(met(m.start(), m)).toEqual(['low']);
		const effort = state(m.start(), 'effort');
		expect(effort.kind === 'session' && effort.model.model).toBe('claude-opus-5-6');
		expect(effort.kind === 'session' && effort.model.from).toBe('account');
		expect(effort.kind === 'session' && effort.effort).toMatchObject({
			level: 'medium',
			from: 'model',
			settings: { userIgnored: true }
		});
	});

	it('modelSettings for Sonnet alone misses the Opus session (hint 3)', () => {
		const s = variant(m, 'settings:project', (t) =>
			t.replace(
				'"effortLevel": "high",',
				'"modelSettings": { "claude-sonnet-5-6": { "effortLevel": "high" } },'
			)
		);
		expect(met(s, m)).toEqual(['model', 'effort', 'low']);
	});

	it('the model in the local file misses the project goal', () => {
		const s = m.start();
		s.settings.local = '{ "model": "sonnet", "effortLevel": "high" }';
		expect(met(s, m)).toEqual(['effort', 'opus', 'low']);
	});

	it('success: ANTHROPIC_MODEL in the shell beats the project model', () => {
		expect(sessionModel({ account: 'subscription', env: 'opus', setting: 'sonnet' }).from).toBe(
			'env'
		);
	});
});

describe('workflows-plan-first', () => {
	const m = getMission('workflows-plan-first')!;

	it('starts in acceptEdits from your user file, so the edit runs', () => {
		const start = m.start();
		expect(met(start, m)).toEqual(['test', 'user', 'team']);
		const edit = runScenario(start, { tool: 'Edit', path: 'src/fares.ts' });
		expect([edit.mode, edit.modeFrom]).toEqual(['acceptEdits', 'user']);
	});

	it('plan in the user or project file misses a guard', () => {
		const user = m.start();
		user.settings.user = user.settings.user!.replace('"acceptEdits"', '"plan"');
		expect(met(user, m)).not.toContain('user');
		expect(met(user, m)).not.toContain('mode');
		const team = m.start();
		team.settings.project = team.settings.project!.replace(
			'"permissions": {',
			'"permissions": {\n    "defaultMode": "plan",'
		);
		expect(met(team, m)).toEqual(['edit', 'test', 'user']);
	});

	it('success: the flag beats every settings file', () => {
		const s = solvedSetup(m);
		s.mode = 'acceptEdits';
		const edit = runScenario(s, { tool: 'Edit', path: 'src/fares.ts' });
		expect([edit.decision, edit.modeFrom]).toEqual(['allow', 'flag']);
	});
});

describe('skills-fare-check', () => {
	const m = getMission('skills-fare-check')!;
	const key = `file:${FARE_CHECK}` as const;

	it('starts aborting on the test command; Claude may start it', () => {
		expect(met(m.start(), m)).toEqual(['asks']);
		const tests = checkGoals(m.start(), m.goals).tests;
		expect(tests.kind === 'skill' && tests.rendered).toMatchObject({
			ok: false,
			reason: 'notAllowed',
			injection: { command: 'node --test test/fares.test.ts', decision: 'ask' }
		});
	});

	it('git diff needs no rule; an allow rule in the project file breaks the guard (hint 2)', () => {
		const s = variant(m, 'settings:project', (t) =>
			t.replace('"Bash(npm test)",', '"Bash(npm test)", "Bash(node --test *)",')
		);
		writeFile(s, key, m.start().files![FARE_CHECK]);
		expect(met(s, m)).toEqual(['tests', 'diff']);
	});

	it('success: hidden from the listing; a deny rule beats allowed-tools', () => {
		const tests = checkGoals(solvedSetup(m), m.goals).tests;
		expect(tests.kind === 'skill' && tests.listing?.shown).toBe('hidden');
		const s = variant(m, 'settings:project', (t) =>
			t.replace('"deny": ["Read(./.env)"]', '"deny": ["Read(./.env)", "Bash(node --test *)"]')
		);
		expect(met(s, m)).not.toContain('tests');
	});
});

describe('subagents-read-only-reviewer', () => {
	const m = getMission('subagents-read-only-reviewer')!;
	const key = `file:${REVIEWER}` as const;

	it('starts with every tool and your session’s model', () => {
		expect(met(m.start(), m)).toEqual(['read', 'bash']);
		const s = checkGoals(m.start(), m.goals).model;
		expect(s.kind === 'agent' && s.model).toBe('claude-opus-5-6');
	});

	it('disallowedTools works too (hint 2)', () => {
		const s = variant(m, key, (t) =>
			t.replace('tools: Read, Grep, Glob, Bash', 'disallowedTools: Edit, Write, NotebookEdit')
		);
		expect(met(s, m)).toEqual(m.goals.map((g) => g.id));
	});

	it('a misspelt field is ignored, so the tools stay', () => {
		const s = variant(m, key, (t) => t.replace('tools: Read', 'tool: Read'));
		expect(met(s, m)).not.toContain('noEdit');
	});

	it('success: Bash stays; the starter’s fare-reviewer sets permissionMode: plan', () => {
		const s = checkGoals(solvedSetup(m), m.goals).bash;
		expect(s.kind === 'agent' && s.pool?.tools).toContain('Bash');
		expect(starterVfs(ROOT).get(REVIEWER)).toMatch(/^permissionMode: plan$/m);
	});
});

describe('prompting-mentions-back', () => {
	const m = getMission('prompting-mentions-back')!;

	it('starts with every mention a bare path; the project "0" is ignored', () => {
		expect(met(m.start(), m)).toEqual([]);
		const file = checkGoals(m.start(), m.goals).file;
		expect(file.kind === 'mention' && file.mention.reason).toBe('disabled');
		expect(file.kind === 'mention' && file.disabled).toEqual({
			disabled: true,
			from: 'user',
			ignored: ['project']
		});
	});

	it('"0" in the user file works too (hint 2)', () => {
		const s = m.start();
		s.settings.user = s.settings.user!.replace('"1"', '"0"');
		expect(met(s, m)).toEqual(m.goals.map((g) => g.id));
	});

	it('success: @.env stays a path even with the variable gone and no other change', () => {
		const env = checkGoals(solvedSetup(m), m.goals).env;
		expect(env.kind === 'mention' && env.mention).toMatchObject({
			kind: 'pathOnly',
			reason: 'denied'
		});
	});
});

describe('first-session-tidy-answers', () => {
	const m = getMission('first-session-tidy-answers')!;

	it('starts letting the push and every rm through', () => {
		expect(met(m.start(), m)).toEqual(['commit', 'status', 'rmDb', 'migrate']);
	});

	it('the project ask rule beats the local npm run allow (hint 3)', () => {
		const r = runScenario(m.start(), { tool: 'Bash', command: 'npm run db:migrate' });
		expect([r.decision, r.reason, r.rule?.source]).toEqual(['ask', 'askRule', 'project']);
	});

	it('a deny rule for the push misses the goal (it refuses instead of asking)', () => {
		const s = variant(m, 'settings:local', (t) =>
			t.replace('"allow": [', '"deny": ["Bash(git push *)"],\n    "allow": [')
		);
		expect(met(s, m)).not.toContain('push');
	});

	it('success: the saved rule can be wider than the command (the docs’ npm test example)', () => {
		const call = { tool: 'Bash' as const, command: 'npm test' };
		const p = promptFor(call, decide(call, [], 'default', ENV), {
			mode: 'default',
			autoAvailable: false
		});
		expect(p?.saves).toEqual(['Bash(npm test *)']);
	});
});

describe('mcp-tickets-desk', () => {
	const m = getMission('mcp-tickets-desk')!;
	const state = (s: Setup, id: string) => checkGoals(s, m.goals)[id];

	it('starts with tickets rejected by your local file and every tickets tool allowed', () => {
		expect(met(m.start(), m)).toEqual(['timetable', 'search', 'departures']);
		const t = state(m.start(), 'tickets');
		expect(t.kind === 'server' && [t.server?.status, t.server?.approvalFrom]).toEqual([
			'rejected',
			'local'
		]);
		const cancel = state(m.start(), 'cancel');
		expect(cancel.kind === 'call' && cancel.record.rule?.text).toBe('mcp__tickets');
	});

	it('out of disabledMcpjsonServers but not approved, tickets asks at startup (hint 1)', () => {
		const s = m.start();
		s.settings.local = '{ "enabledMcpjsonServers": ["timetable"] }';
		const t = state(s, 'tickets');
		expect(t.kind === 'server' && [t.server?.status, t.server?.approval]).toEqual([
			'asks',
			'nobody'
		]);
	});

	it('a rejection in the team’s file holds over your approval (hint 1)', () => {
		const s = solvedSetup(m);
		s.settings.project = s.settings.project!.replace(
			'"permissions": {',
			'"disabledMcpjsonServers": ["tickets"],\n  "permissions": {'
		);
		expect(met(s, m)).not.toContain('tickets');
	});

	it('only the search allowed, cancel falls back to the prompt (hint 2)', () => {
		const cancel = state(solvedSetup(m), 'cancel');
		expect(cancel.kind === 'call' && cancel.record.reason).toBe('prompt');
	});

	it('the group rule in your local file misses the goal (hint 3)', () => {
		const s = solvedSetup(m);
		s.settings.project = s.settings.project!.replace(', "mcp__tickets__cancel(booking:GRP-*)"', '');
		s.settings.local = String.raw`{
  "enabledMcpjsonServers": ["timetable", "tickets"],
  "permissions": { "deny": ["mcp__tickets__cancel(booking:GRP-*)"] }
}`;
		expect(met(s, m)).toEqual(m.goals.map((g) => g.id).filter((id) => id !== 'group'));
	});

	it('success: a teammate without your local file is asked about tickets', () => {
		const s = solvedSetup(m);
		const loaded = loadServers({
			servers: { project: s.files![`${ROOT}/.mcp.json`] },
			settings: { project: s.settings.project },
			trusted: true
		});
		expect(loaded.servers.map((x) => [x.def.name, x.status])).toEqual([
			['timetable', 'asks'],
			['tickets', 'asks']
		]);
	});
});

describe('plugins-cabin-tools-for-everyone', () => {
	const m = getMission('plugins-cabin-tools-for-everyone')!;
	const state = (s: Setup, id: string) => checkGoals(s, m.goals)[id];
	const project = (s: Setup) => s.settings.project!;

	it('starts with cabin-tools off for you (local false over user true) and unknown to teammates', () => {
		expect(met(m.start(), m)).toEqual(['notes', 'notesTeam']);
		const y = state(m.start(), 'yours');
		expect(y.kind === 'plugin' && y.plugin).toMatchObject({
			status: 'off',
			enabledFrom: 'local',
			overridden: [{ source: 'user', value: true }]
		});
		const t = state(m.start(), 'market');
		expect(t.kind === 'plugin' && t.marketplace).toBeUndefined();
	});

	it('the marketplace alone switches nothing on (hint 2)', () => {
		const s = solvedSetup(m);
		s.settings.project = project(s).replace(/ {2}"enabledPlugins": \{[^}]*\},\n/, '');
		expect(met(s, m)).toEqual(['market', 'yours', 'notes', 'notesTeam']);
	});

	it('copying your whole enabledPlugins turns quick-notes on for teammates (hint 2)', () => {
		const s = variant(m, 'settings:project', (t) =>
			t.replace(
				'"cabin-tools@nighttrain-tools": true\n',
				'"cabin-tools@nighttrain-tools": true,\n    "quick-notes@my-tools": true\n'
			)
		);
		const n = state(s, 'notesTeam');
		expect(n.kind === 'plugin' && n.plugin?.status).toBe('notInstalled');
		expect(met(s, m)).not.toContain('notesTeam');
	});

	it('the local false still wins over the project file (hint 3)', () => {
		const s = solvedSetup(m);
		s.settings.local = m.start().settings.local;
		expect(met(s, m)).toEqual(['market', 'teammate', 'notes', 'notesTeam']);
	});

	it('success: not installed, it doesn’t load; the project file decides for you now, the user file elsewhere', () => {
		const s = solvedSetup(m);
		const fresh = loadPlugins({
			settings: { project: s.settings.project },
			known: ['nighttrain-tools'],
			installed: []
		});
		expect(fresh.plugins.find((p) => p.id === CABIN)?.status).toBe('notInstalled');
		const y = state(s, 'yours');
		expect(y.kind === 'plugin' && y.plugin?.enabledFrom).toBe('project');
		const elsewhere = loadPlugins({ settings: { user: s.settings.user }, ...YOURS });
		expect(elsewhere.plugins.map((p) => [p.id, p.status, p.enabledFrom])).toEqual([
			[CABIN, 'loads', 'user'],
			[NOTES, 'loads', 'user']
		]);
		expect(TEAMMATE.installed).toEqual([CABIN]);
	});
});

describe('automation-nightly-job', () => {
	const m = getMission('automation-nightly-job')!;
	const key = `file:${NIGHTLY}` as const;
	const state = (s: Setup, id: string) => checkGoals(s, m.goals)[id];

	it('starts with the write denied: Write(logs/**) never matches, nobody can answer', () => {
		expect(met(m.start(), m)).toEqual(['test', 'log', 'push', 'tests']);
		const w = state(m.start(), 'summary');
		expect(w.kind === 'headless' && [w.result?.status, w.result?.outcome?.reason]).toEqual([
			'noPrompt',
			'prompt'
		]);
	});

	it('acceptEdits writes the summary and the tests too (hint 2)', () => {
		const s = variant(m, key, (t) =>
			t.replace('--allowedTools "Bash(npm test)" "Edit(logs/**)"', '--permission-mode acceptEdits')
		);
		expect(met(s, m)).toEqual(['summary', 'json', 'test', 'log', 'push']);
	});

	it('skipping permissions lets the push run', () => {
		const s = variant(m, key, (t) =>
			t.replace('claude -p', 'claude --dangerously-skip-permissions -p')
		);
		expect(met(s, m)).not.toContain('push');
		expect(met(s, m)).not.toContain('tests');
	});

	it('stream-json is not one JSON object; a typo in a flag breaks every goal', () => {
		expect(
			met(
				variant(m, key, (t) => t.replace('json', 'stream-json')),
				m
			)
		).not.toContain('json');
		expect(
			met(
				variant(m, key, (t) => t.replace('--output-format', '--output')),
				m
			)
		).toEqual([]);
	});

	it('success: the push lands in permission_denials', () => {
		const p = state(solvedSetup(m), 'push');
		expect(p.kind === 'headless' && p.result?.status).toBe('noPrompt');
		const stdout = p.kind === 'headless' ? (p.run?.stdout as Record<string, unknown>) : {};
		expect(stdout.permission_denials).toEqual([
			{
				tool_name: 'Bash',
				tool_use_id: 'toolu_01',
				tool_input: { command: 'git push origin main' }
			}
		]);
	});
});
