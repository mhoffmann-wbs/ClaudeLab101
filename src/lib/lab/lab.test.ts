// Pins what the Config Lab shows for the reference setup, through lib/lab/run.ts (the simulators).

import { describe, expect, it } from 'vitest';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import { labFiles, writeFile } from './files.ts';
import { runScenario } from './run.ts';
import { NO_PUSH_HOOK, presetById, presets } from './presets.ts';
import { scenarios } from './scenarios.ts';
import { stepOf, steps, whySteps } from './why.ts';
import { HOME, LEGACY_HOOK, referenceSetup, ROOT, type Setup } from './setup.ts';

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const run = (call: ToolCall, change: (s: Setup) => void = () => {}) => {
	const setup = referenceSetup();
	change(setup);
	return runScenario(setup, call);
};
const rel = (path: string) => path.replace(ROOT + '/', '').replace(HOME, '~');

describe('lab/setup', () => {
	it('the reference setup resolves with nothing ignored', () => {
		const r = run(bash('npm test'));
		expect(r.resolved.ignored).toEqual([]);
		expect(r.mode).toBe('default');
		expect(r.modeFrom).toBe('default');
	});

	it('holds the repo instruction files and your user CLAUDE.md', () => {
		expect(Object.keys(referenceSetup().memory).map(rel).sort()).toEqual([
			'.claude/rules/fares.md',
			'.claude/rules/testing.md',
			'CLAUDE.md',
			'migrations/CLAUDE.md',
			'~/.claude/CLAUDE.md'
		]);
	});
});

describe('lab/run: the reference setup', () => {
	it.each([
		[bash('npm test'), 'allow', 'allowRule', 'Bash(npm test)'],
		[bash('npm run db:migrate'), 'ask', 'askRule', 'Bash(npm run db:migrate)'],
		[bash('git push origin main'), 'ask', 'prompt', undefined],
		[{ tool: 'Read', path: '.env' }, 'deny', 'denyRule', 'Read(./.env)'],
		[{ tool: 'Read', path: 'src/fares.ts' }, 'allow', 'readOnly', undefined],
		[{ tool: 'Edit', path: 'src/fares.ts' }, 'allow', 'allowRule', 'Edit(src/**)'],
		[
			{ tool: 'WebFetch', url: 'https://nodejs.org/api/test.html' },
			'allow',
			'allowRule',
			'WebFetch(domain:nodejs.org)'
		]
	] as [ToolCall, string, string, string | undefined][])(
		'%j → %s (%s)',
		(call, decision, reason, rule) => {
			const r = run(call);
			expect(r.decision).toBe(decision);
			expect(r.reason).toBe(reason);
			expect(r.rule?.text).toBe(rule);
			if (rule) expect(r.rule?.file).toBe('.claude/settings.json');
		}
	);

	it('the PreToolUse hook blocks an edit under src/legacy/ and skips other edits', () => {
		const legacy = run({ tool: 'Edit', path: 'src/legacy/tariff.cjs' });
		expect(legacy.decision).toBe('deny');
		expect(legacy.reason).toBe('hookDeny');
		expect(legacy.hooks.runs.map((s) => [s.handler.command, s.source])).toEqual([
			[LEGACY_HOOK, 'project']
		]);
		expect(legacy.hookEffect.reasons[0]).toMatch(/src\/legacy/);
		// The Edit(src/**) allow rule alone would have run it.
		expect(legacy.outcome.rules.decision).toBe('allow');

		const fares = run({ tool: 'Edit', path: 'src/fares.ts' });
		expect(fares.hooks.runs).toEqual([]);
		expect(fares.hooks.skipped.map((s) => s.reason)).toEqual(['if']);
		expect(run(bash('npm test')).hooks.skipped.map((s) => s.reason)).toEqual(['matcher']);
	});

	it('loads the CLAUDE.md files at launch, and a folder file or path rule once its file is touched', () => {
		const files = (call: ToolCall) =>
			run(call).memory.loaded.map((m) => [rel(m.path), m.trigger ? 'touch' : 'launch']);
		expect(files(bash('npm test'))).toEqual([
			['~/.claude/CLAUDE.md', 'launch'],
			['CLAUDE.md', 'launch'],
			['.claude/rules/testing.md', 'launch']
		]);
		expect(files({ tool: 'Read', path: 'migrations/001_routes.sql' })).toContainEqual([
			'migrations/CLAUDE.md',
			'touch'
		]);
		expect(files({ tool: 'Edit', path: 'src/fares.ts' })).toContainEqual([
			'.claude/rules/fares.md',
			'touch'
		]);
		// A refused read touches nothing.
		expect(files({ tool: 'Read', path: '.env' })).toHaveLength(3);
	});
});

describe('lab/run: what was ignored or overridden and mattered', () => {
	it('an untrusted folder: the project allow rule waits, so npm test asks', () => {
		const r = run(bash('npm test'), (s) => (s.trusted = false));
		expect(r.decision).toBe('ask');
		expect(r.ignored).toEqual([
			{
				source: 'project',
				path: 'permissions.allow',
				value: ['Bash(npm test)'],
				reason: 'waitsForTrust'
			}
		]);
		// The same dropped list doesn't matter to a call none of its rules match.
		expect(run(bash('git status'), (s) => (s.trusted = false)).ignored).toEqual([]);
	});

	it('a broken local file is ignored whole and named for every call', () => {
		const r = run(bash('npm test'), (s) => (s.settings.local = '{ "permissions": '));
		expect(r.decision).toBe('allow');
		expect(r.ignored).toMatchObject([{ source: 'local', path: '', reason: 'brokenFile' }]);
	});

	it('the mode: the flag beats defaultMode; auto from a project file is ignored', () => {
		const flag = run({ tool: 'Edit', path: 'README.md' }, (s) => {
			s.settings.local = '{ "permissions": { "defaultMode": "plan" } }';
			s.mode = 'acceptEdits';
		});
		expect([flag.mode, flag.modeFrom, flag.decision]).toEqual(['acceptEdits', 'flag', 'allow']);
		const local = run({ tool: 'Edit', path: 'README.md' }, (s) => {
			s.settings.local = '{ "permissions": { "defaultMode": "acceptEdits" } }';
		});
		expect([local.mode, local.modeFrom]).toEqual(['acceptEdits', 'local']);
		const auto = run(bash('npm test'), (s) => {
			s.settings.project = '{ "permissions": { "defaultMode": "auto" } }';
		});
		expect(auto.mode).toBe('default');
		expect(auto.ignored).toMatchObject([
			{ path: 'permissions.defaultMode', reason: 'notFromProject' }
		]);
	});
});

describe('lab/scenarios', () => {
	it("Read(./.env) is a bare filename: it also denies the agency tool's .env (#how-deep-a-pattern-matches)", () => {
		const r = run(scenarios.find((s) => s.id === 'readAgencyEnv')!.call);
		expect([r.decision, r.rule?.text]).toEqual(['deny', 'Read(./.env)']);
	});

	it('the reference setup decides every scenario as listed', () => {
		for (const s of scenarios) expect(run(s.call).decision, s.id).toBe(s.expect);
	});

	it('ids are unique', () => {
		expect(new Set(scenarios.map((s) => s.id)).size).toBe(scenarios.length);
	});

	it('in the compound command, npm test is approved and git push is what asks', () => {
		const r = run(scenarios.find((s) => s.id === 'testAndPush')!.call);
		expect(r.outcome.rules.parts?.map((p) => [p.text, p.allowedBy !== undefined])).toEqual([
			['npm test', true],
			['git push origin main', false]
		]);
	});

	it('git log is approved by the allow rule in your user file', () => {
		const r = run(scenarios.find((s) => s.id === 'log')!.call);
		expect([r.reason, r.rule?.text, r.rule?.source, r.rule?.file]).toEqual([
			'allowRule',
			'Bash(git log *)',
			'user',
			'~/.claude/settings.json'
		]);
	});
});

describe('lab/presets', () => {
	const scenario = (id: string) => scenarios.find((s) => s.id === id)!;

	it.each(presets.map((p) => [p.id, p] as const))('%s', (_, p) => {
		const s = p.setup();
		const r = runScenario(s, scenario(p.scenario).call);
		expect([r.decision, r.reason]).toEqual([p.expect.decision, p.expect.reason]);
		// One thing changed: the same call turns out differently in the reference setup (the same,
		// for an `unchanged` preset),
		// and no file the preset writes is broken or has a dropped rule.
		const ref = run(scenario(p.scenario).call);
		if (p.unchanged) expect([ref.decision, ref.reason]).toEqual([r.decision, r.reason]);
		else expect([ref.decision, ref.reason]).not.toEqual([r.decision, r.reason]);
		expect(r.resolved.ignored.filter((i) => i.reason !== 'waitsForTrust')).toEqual([]);
		for (const level of p.changes)
			expect(s.settings[level]).not.toBe(referenceSetup().settings[level]);
	});

	it('ids are unique and every preset names a scenario', () => {
		expect(new Set(presets.map((p) => p.id)).size).toBe(presets.length);
		for (const p of presets) expect(scenario(p.scenario), p.id).toBeDefined();
	});

	it('the deciding rule comes from the level the preset is about', () => {
		const rule = (id: string) => {
			const p = presetById(id)!;
			return runScenario(p.setup(), scenario(p.scenario).call).rule;
		};
		expect([rule('localAllowUnderDeny')?.source, rule('localAllowUnderDeny')?.text]).toEqual([
			'project',
			'Read(./.env)'
		]);
		expect([rule('cliDenyOverLocalAllow')?.source, rule('cliDenyOverLocalAllow')?.file]).toEqual([
			'cli',
			'--settings'
		]);
	});

	it('acceptEdits comes from the local file; untrusted names the dropped allow rule', () => {
		const acc = runScenario(presetById('acceptEdits')!.setup(), scenario('editReadme').call);
		expect([acc.mode, acc.modeFrom]).toEqual(['acceptEdits', 'local']);
		const unt = runScenario(presetById('untrusted')!.setup(), scenario('test').call);
		expect(unt.ignored).toMatchObject([{ source: 'project', reason: 'waitsForTrust' }]);
	});

	it('the push hook: runs for git push, also blocks the compound command, skips npm test', () => {
		const s = presetById('hookBlocksPush')!.setup();
		expect(runScenario(s, scenario('testAndPush').call).decision).toBe('deny');
		const t = runScenario(s, scenario('test').call);
		expect(t.decision).toBe('allow');
		expect(t.hooks.skipped.map((h) => [h.handler.command, h.reason])).toEqual([
			[NO_PUSH_HOOK, 'if'],
			[LEGACY_HOOK, 'matcher']
		]);
	});

	it('userSlashAnchor: the user rule anchors at ~/.claude, so it blocks ~/.claude/tools/agency-export/', () => {
		const s = presetById('userSlashAnchor')!.setup();
		const r = runScenario(s, {
			tool: 'Read',
			path: `${HOME}/.claude/tools/agency-export/notes.md`
		});
		expect([r.decision, r.rule?.text, r.rule?.source]).toEqual([
			'deny',
			'Read(/tools/agency-export/**)',
			'user'
		]);
	});

	it('disableAllHooks: the legacy hook is skipped, so Edit(src/**) approves the edit', () => {
		const r = runScenario(presetById('disableAllHooks')!.setup(), scenario('editLegacy').call);
		expect(r.hooks.skipped.map((h) => h.reason)).toEqual(['disabled']);
		expect(r.rule?.text).toBe('Edit(src/**)');
	});
});

describe('lab/files', () => {
	it('lists the five levels highest first, then your instructions and the repo top-down', () => {
		expect(labFiles(referenceSetup()).map((f) => f.name)).toEqual([
			'managed-settings.json',
			'--settings',
			'.claude/settings.local.json',
			'.claude/settings.json',
			'~/.claude/settings.json',
			'~/.claude/CLAUDE.md',
			'CLAUDE.md',
			'.claude/rules/fares.md',
			'.claude/rules/testing.md',
			'migrations/CLAUDE.md'
		]);
	});

	it('a write lands in the setup; broken JSON reaches the resolver as an ignored file', () => {
		const s = referenceSetup();
		writeFile(s, 'settings:local', '{ "permissions": ');
		writeFile(s, `memory:${ROOT}/CLAUDE.md`, '# sleeper');
		expect(s.memory[`${ROOT}/CLAUDE.md`]).toBe('# sleeper');
		expect(runScenario(s, bash('npm test')).ignored).toMatchObject([
			{ source: 'local', reason: 'brokenFile' }
		]);
	});
});

describe('lab/why', () => {
	const decided = (call: ToolCall, setup = referenceSetup()) =>
		whySteps(runScenario(setup, call).reason).find((st) => st.state === 'decided')?.id;
	const sc = (id: string) => scenarios.find((s) => s.id === id)!.call;

	it('marks the step that decided each reference scenario', () => {
		expect(Object.fromEntries(scenarios.map((s) => [s.id, decided(s.call)]))).toEqual({
			readFares: 'allow',
			readEnv: 'deny',
			readAgencyEnv: 'deny',
			readAgencyReadme: 'allow',
			editFares: 'allow',
			editLegacy: 'hookBlock',
			editReadme: 'fallback',
			test: 'allow',
			migrate: 'ask',
			log: 'allow',
			push: 'fallback',
			testAndPush: 'fallback',
			outside: 'fallback',
			fetchDocs: 'allow'
		});
	});

	it('steps before the deciding one passed, the ones after were not reached', () => {
		expect(whySteps('askRule').map((st) => st.state)).toEqual([
			'passed',
			'passed',
			'decided',
			...Array(6).fill('notReached')
		]);
	});

	it('a protected path decides before a hook allow; plan holds an edit before allow rules', () => {
		expect(stepOf('protectedPath')).toBe('protected');
		expect(steps.indexOf('protected')).toBeLessThan(steps.indexOf('hookAnswer'));
		const plan = referenceSetup();
		plan.mode = 'plan';
		expect(decided(sc('editFares'), plan)).toBe('modeFirst');
	});

	it('records what each hook returned', () => {
		expect(run(sc('editLegacy')).hookResults.map((r) => r.exit)).toEqual([2]);
	});
});
