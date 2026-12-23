// Pins what the Config Lab shows for the reference setup, through lib/lab/run.ts (the simulators).

import { describe, expect, it } from 'vitest';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import { runScenario } from './run.ts';
import { scenarios } from './scenarios.ts';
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
		expect(r.ignored).toMatchObject([{ source: 'project', reason: 'waitsForTrust' }]);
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
