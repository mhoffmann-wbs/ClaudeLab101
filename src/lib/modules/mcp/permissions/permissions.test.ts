// Pins what mcp/permissions claims, through sim/permissions (play.ts).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { labMcp, labSettings, settings, terminalPrompt, tries } from './examples.ts';
import { decide } from '#lib/sim/permissions/decide.ts';
import { env, play, readRules } from './play.ts';

const outcome = (text: string, mode: Parameters<typeof play>[1], id: string) =>
	play(text, mode).outcomes.find((o) => o.sc.id === id)!.out;

describe('mcp/permissions', () => {
	it('default mode: every call gets what examples.ts claims', () => {
		for (const { sc, out } of play(settings, 'default').outcomes) {
			expect(out.decision, sc.id).toBe(sc.expect.decision);
			expect(out.reason, sc.id).toBe(sc.expect.reason);
			expect(out.rule?.text, sc.id).toBe(sc.expect.rule);
		}
	});

	it('the parameter rule ignores letter case: grp-88 is refused too', () => {
		const { rules } = readRules(JSON.parse(settings).permissions);
		const call = { tool: 'mcp__tickets__cancel', input: { booking: 'grp-88' } };
		expect(decide(call, rules, 'default', env).decision).toBe('deny');
	});

	it('try 1: an allow rule with a parameter is skipped; cancel SLP-2041 still asks', () => {
		const p = play(tries.allowCancelSlp, 'default');
		expect(p.read.skipped.map((r) => r.text)).toEqual(['mcp__tickets__cancel(booking:SLP-*)']);
		expect(outcome(tries.allowCancelSlp, 'default', 'cancel').decision).toBe('ask');
	});

	it('try 2: allow mcp__* approves nothing, so search asks; mcp__tickets__* approves cancel but not the group or refund', () => {
		expect(outcome(tries.allowAllMcp, 'default', 'search')).toMatchObject({
			decision: 'ask',
			reason: 'prompt'
		});
		expect(outcome(tries.allowAllMcp, 'default', 'departures').decision).toBe('allow');
		expect(outcome(tries.allowTickets, 'default', 'cancel').decision).toBe('allow');
		expect(outcome(tries.allowTickets, 'default', 'cancel-group').decision).toBe('deny');
		expect(outcome(tries.allowTickets, 'default', 'refund').reason).toBe('mcpInteraction');
	});

	it('try 3: bypassPermissions still asks for the refund and refuses the group; dontAsk refuses both and cancel', () => {
		expect(outcome(settings, 'bypassPermissions', 'refund').decision).toBe('ask');
		expect(outcome(settings, 'bypassPermissions', 'cancel-group').decision).toBe('deny');
		expect(outcome(settings, 'bypassPermissions', 'cancel').decision).toBe('allow');
		expect(outcome(settings, 'dontAsk', 'refund').reason).toBe('mcpInteractionDontAsk');
		expect(outcome(settings, 'dontAsk', 'cancel')).toMatchObject({
			decision: 'deny',
			reason: 'dontAsk'
		});
	});

	it('a parameter rule for a whole server or a tool pattern is skipped at load', () => {
		const r = readRules({
			deny: ['mcp__tickets(booking:GRP-*)', 'mcp__tickets__*(booking:GRP-*)']
		});
		expect(r.rules).toEqual([]);
		expect(r.skipped.length).toBe(2);
	});

	it('terminal task: the lab files are the starter’s; departures runs, route is refused', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab');
		expect(JSON.parse(readFileSync(`${lab}/mcp-permissions.json`, 'utf8'))).toEqual(
			JSON.parse(labSettings)
		);
		expect(JSON.parse(readFileSync(`${lab}/mcp.json`, 'utf8'))).toEqual(JSON.parse(labMcp));
		const { rules } = readRules(JSON.parse(labSettings).permissions);
		expect(decide({ tool: 'mcp__timetable__departures' }, rules, 'default', env).decision).toBe(
			'allow'
		);
		expect(decide({ tool: 'mcp__timetable__route' }, rules, 'default', env).decision).toBe('deny');
		expect(terminalPrompt).toMatch(/timetable/);
	});
});
