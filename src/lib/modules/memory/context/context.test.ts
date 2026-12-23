// Pins what the module's text claims about the context window, through sim/context.

import { describe, expect, it } from 'vitest';
import { compactWindow, parseWindow } from '#lib/sim/context/budget.ts';
import { model, steps, task } from './examples.ts';
import { play } from './play.ts';

const win = (autocompact?: string) =>
	compactWindow({ model, perModel: autocompact ? parseWindow(autocompact) : undefined });
const index = (id: string) => steps.findIndex((s) => s.id === id);
const all = steps.length;
const startup = steps.filter((s) => s.startup).map((s) => s.id);

describe('memory/context', () => {
	it('about 5,000 tokens before you type, under 8,000 after the fares task', () => {
		expect(Math.round(play(steps, startup.length, win()).total / 1000)).toBe(5);
		const afterTask = play(steps, index('summary-1') + 1, win()).total;
		expect(afterTask).toBeGreaterThan(7_000);
		expect(afterTask).toBeLessThan(8_000);
		expect(afterTask - play(steps, startup.length, win()).total).toBeLessThan(3_000);
	});

	it('Opus 5.5 on auto: window 400K, compaction at about 367K', () => {
		expect(win()).toEqual({ window: 400_000, triggerAt: 367_000, source: 'auto' });
	});

	it('the four log batches pass 367K; the automatic pass runs before Claude’s answer', () => {
		const p = play(steps, all, win());
		expect(p.compactions).toHaveLength(1);
		expect(p.compactions[0]).toMatchObject({ at: index('answer'), kind: 'auto' });
		expect(p.compactions[0].tokensBefore).toBeGreaterThan(367_000);
		expect(play(steps, index('logs-apr'), win()).compactions).toEqual([]);
	});

	it('after compaction: startup content and a summary; the path-scoped rule and every read are gone', () => {
		const p = play(steps, all, win());
		expect(p.items.map((i) => i.label)).toEqual([...startup, 'Conversation summary', 'answer']);
		expect(p.compactions[0].dropped).toContain('fares-rule');
		expect(p.compactions[0].dropped).toContain('read-fares');
		expect(p.total).toBeLessThan(10_000);
	});

	it('/compact after the first task: startup plus a summary', () => {
		const p = play(steps, index('summary-1') + 1, win(), new Set([index('summary-1')]));
		expect(p.items.map((i) => i.label)).toEqual([...startup, 'Conversation summary']);
	});

	it('terminal task: reading src/fares.ts is what loads fares.md', () => {
		expect(task.prompt).toContain('src/fares.ts');
		expect(index('fares-rule')).toBe(index('read-fares') + 1);
	});

	it('try 1: /autocompact 1m: no compaction, about 377K in use', () => {
		const p = play(steps, all, win('1m'));
		expect(p.compactions).toEqual([]);
		expect(Math.round(p.total / 1000)).toBe(377);
	});

	it('try 2: /autocompact 200k: two compactions, the first after February', () => {
		const p = play(steps, all, win('200k'));
		expect(p.compactions.map((c) => c.at)).toEqual([index('logs-mar'), index('answer')]);
	});

	it('try 3: /compact after the first task doesn’t stop the automatic pass later', () => {
		const p = play(steps, all, win(), new Set([index('summary-1')]));
		expect(p.compactions.map((c) => c.kind)).toEqual(['manual', 'auto']);
	});
});
