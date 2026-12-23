// Pins what the module's text claims about path rules, through the simulator.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decide } from '#lib/sim/permissions/decide.ts';
import { expandPath, pathMatches } from '#lib/sim/permissions/paths.ts';
import { parseRule, rulesOf } from '#lib/sim/permissions/rules.ts';
import type { Env, RuleKind, Source, ToolCall } from '#lib/sim/permissions/types.ts';
import { starterFiles } from '#lib/starter/files.ts';
import { outside, presets, reach, settings } from './examples.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const files = [...Object.keys(starterFiles).sort(), ...outside];
const absolute = (f: string) => (f.startsWith('//') ? f.slice(1) : expandPath(env, f));
const matching = (rule: string, kind: RuleKind, source: Source = 'project') => {
	const spec = parseRule(rule, kind, source)!.specifier!;
	return files.filter((f) => pathMatches(spec, kind, source, absolute(f), env));
};
const rules = rulesOf(JSON.parse(settings).permissions, 'project');
const run = (call: ToolCall, e: Env = env) => decide(call, rules, 'default', e);

describe('permissions/paths', () => {
	it('starts the terminal task with the same settings as the lesson', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab/paths.json');
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(settings));
	});

	it('the repo has the nested src/ and .env the text points at', () => {
		expect(files).toContain('tools/agency-export/.env');
		expect(files).toContain('tools/agency-export/src/export.ts');
	});

	it('matches every preset as the text says', () => {
		for (const p of presets)
			expect(matching(p.rule, p.kind, p.source), p.id).toEqual([...p.matches].sort());
	});

	it('a single slash in user settings starts at ~/.claude', () => {
		const spec = '/src/**';
		expect(pathMatches(spec, 'deny', 'user', '/home/you/.claude/src/a.ts', env)).toBe(true);
		expect(pathMatches(spec, 'deny', 'project', '/home/you/sleeper/src/fares.ts', env)).toBe(true);
	});

	it('decides every call of the second part as the text says', () => {
		for (const r of reach) expect(run(r.call).decision, r.id).toBe(r.expect);
		expect(run({ tool: 'Glob', path: 'tools/agency-export/.env' }).decision).toBe('deny');
		expect(run({ tool: 'Write', path: '.env' }).reason).toBe('readDenyBlocksEdit');
		for (const command of ['head .env', 'tail -n 2 .env', "sed -n '1p' .env"])
			expect(run({ tool: 'Bash', command }).decision, command).toBe('deny');
	});

	it('reads outside the working directory ask, unless the folder is added', () => {
		const key: ToolCall = { tool: 'Read', path: '/home/you/.ssh/id_ed25519' };
		expect(run(key)).toMatchObject({ decision: 'ask', reason: 'prompt' });
		expect(run(key, { ...env, additionalDirectories: ['/home/you/.ssh'] }).decision).toBe('allow');
		const allow = rulesOf({ allow: ['Read(~/.ssh/**)'] }, 'project');
		expect(decide(key, allow, 'default', env).decision).toBe('allow');
	});

	it('terminal task: the agency .env is refused to Read and cat, the README is readable', () => {
		expect(run({ tool: 'Read', path: 'tools/agency-export/.env' }).reason).toBe('denyRule');
		expect(run({ tool: 'Bash', command: 'cat tools/agency-export/.env' }).decision).toBe('deny');
		expect(run({ tool: 'Read', path: 'tools/agency-export/README.md' }).decision).toBe('allow');
	});

	it('try 1: /etc/hosts with one slash starts at the project root and matches nothing', () => {
		expect(matching('Read(/etc/hosts)', 'deny')).toEqual([]);
	});

	it('try 2: allow vs deny on src/** differs by the agency export’s src', () => {
		const allow = matching('Edit(src/**)', 'allow');
		const deny = matching('Edit(src/**)', 'deny');
		expect(deny.filter((f) => !allow.includes(f))).toEqual(['tools/agency-export/src/export.ts']);
	});

	it('try 3: *.env matches both .env files, not .env.example', () => {
		expect(matching('Read(*.env)', 'deny')).toEqual(['.env', 'tools/agency-export/.env']);
	});
});
