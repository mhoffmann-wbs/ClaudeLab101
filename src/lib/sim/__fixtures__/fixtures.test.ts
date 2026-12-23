// The simulator against real Claude Code: every fixture scripts/record.mjs saved must agree with
// decide() on whether the case's call runs. A run uses --permission-prompts none, so "ask" shows up
// as refused; that is all a fixture can tell apart. Fixtures recorded with another Claude Code than
// CC_VERSION only warn: re-record them, or bump CC_VERSION with the docs.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decide } from '../permissions/decide.ts';
import { rulesOf } from '../permissions/rules.ts';
import type { Env, Mode, ToolCall } from '../permissions/types.ts';
import { CC_VERSION } from '../version.ts';
import { cases } from './cases.ts';

interface Fixture {
	case: string;
	ccVersion: string;
	settings: { permissions: { allow?: string[]; ask?: string[]; deny?: string[] } };
	mode: Mode;
	call: ToolCall;
	toolCalls: { tool: string; input: Record<string, unknown>; ran: boolean }[];
}

const dir = import.meta.dirname;
const fixtures: Fixture[] = readdirSync(dir)
	.filter((f) => f.endsWith('.json'))
	.map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

/** The recorded tool call that is the case's call. */
function recorded(f: Fixture) {
	const c = f.call;
	return f.toolCalls.find((t) =>
		'command' in c
			? t.tool === 'Bash' && t.input.command === c.command
			: 'path' in c && t.tool === c.tool && t.input.file_path === c.path
	);
}

describe('fixtures', () => {
	it('every case is one the recorder knows, with its current settings', () => {
		const ids = cases.map((c) => c.id);
		expect(ids.length).toBe(new Set(ids).size);
		for (const f of fixtures) {
			const c = cases.find((k) => k.id === f.case);
			expect(c, `${f.case}: no such case in cases.ts`).toBeDefined();
			expect({ settings: f.settings, mode: f.mode, call: f.call }, f.case).toEqual({
				settings: c!.settings,
				mode: c!.mode,
				call: c!.call
			});
		}
	});

	it.skipIf(fixtures.length === 0)('the simulator agrees with every recording', () => {
		for (const f of fixtures) {
			if (f.ccVersion !== CC_VERSION)
				console.warn(`${f.case}: recorded with ${f.ccVersion}, CC_VERSION is ${CC_VERSION}`);
			const rec = recorded(f);
			expect(rec, `${f.case}: Claude didn't make the call; re-record`).toBeDefined();
			const sim = decide(f.call, rulesOf(f.settings.permissions, 'project'), f.mode, env);
			expect(rec!.ran, `${f.case}: simulator says ${sim.decision} (${sim.reason})`).toBe(
				sim.decision === 'allow'
			);
		}
	});
});
