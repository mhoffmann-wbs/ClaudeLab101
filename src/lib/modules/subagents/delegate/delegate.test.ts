// Pins the module's numbers against the starter's logs and its claims through sim/agents and
// sim/context (play.ts).

import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import {
	answer,
	FAILED_BOOKINGS,
	FAILED_LINES,
	FAILED_TOKENS,
	GREP_TOKENS,
	reports,
	SUMMARY_TOKENS,
	workers
} from './examples.ts';
import { play } from './play.ts';

const dir = resolve(import.meta.dirname, '../../../../../starter/sleeper/logs');
const nt401 = readdirSync(dir)
	.filter((f) => /^bookings-2026-03-\d\d\.log$/.test(f))
	.sort()
	.flatMap((f) => readFileSync(resolve(dir, f), 'utf8').split('\n'))
	.filter((l) => l.includes('NT401'));

describe('subagents/delegate: the logs', () => {
	it('the grep returns GREP_TOKENS', () => {
		expect(estimateTokens(nt401.join('\n') + '\n')).toBe(GREP_TOKENS);
	});

	it('the failing lines: from 3 March, agency groups in couchettes, as the answer says', () => {
		const failed = nt401.filter((l) => l.includes('No fare for couchette yet'));
		expect(failed.length).toBe(FAILED_LINES);
		expect(Math.abs(estimateTokens(failed.join('\n') + '\n') - FAILED_TOKENS)).toBeLessThan(10);
		expect(failed.filter((l) => l.includes('booking.failed')).length).toBe(FAILED_BOOKINGS);
		expect(failed.every((l) => / pax=[3-6] /.test(l) && l.includes('agent=agency'))).toBe(true);
		expect(failed[0].slice(0, 10)).toBe('2026-03-03');
		const groups = nt401.filter((l) => l.includes('booking.created') && / pax=[3-6] /.test(l));
		expect(groups.length).toBeGreaterThan(0);
		expect(groups.at(-1)!.slice(0, 10)).toBe('2026-03-02');
		expect(answer.en).toContain(String(FAILED_BOOKINGS));
	});
});

describe('subagents/delegate: the contexts', () => {
	it('inline, the whole grep output lands in your conversation', () => {
		const p = play('main', 'summary');
		expect(p.sub).toBeUndefined();
		expect(p.main.added).toBeGreaterThan(GREP_TOKENS);
	});

	it('delegated with a summary, your conversation grows by under 1% of that', () => {
		for (const w of ['Explore', 'general-purpose'] as const) {
			const p = play(w, 'summary');
			expect(p.main.added).toBeLessThan(GREP_TOKENS / 100);
			expect(p.sub!.usage.total).toBeGreaterThan(GREP_TOKENS);
		}
	});

	it('try: asking for every failing line brings back about 50 times the summary', () => {
		const a = play('Explore', 'summary').main.added;
		const b = play('Explore', 'everyLine').main.added;
		expect(Math.round(FAILED_TOKENS / SUMMARY_TOKENS)).toBe(51);
		expect(b - a).toBe(FAILED_TOKENS - SUMMARY_TOKENS);
	});

	it('Explore starts without CLAUDE.md and git status; general-purpose with both', () => {
		expect(play('Explore', 'summary').sub!.leftOut).toEqual([
			'claudeMdBuiltin',
			'gitStatusBuiltin'
		]);
		const gp = play('general-purpose', 'summary').sub!;
		expect(gp.leftOut).toEqual([]);
		expect(gp.items.map((i) => i.label)).toContain('CLAUDE.md');
	});

	it('both subagents run on the main conversation’s model, with its window', () => {
		for (const w of ['Explore', 'general-purpose'] as const)
			expect(play(w, 'summary').sub!.model).toBe('claude-opus-5-5');
	});

	it('every choice stays below the compaction line of the main window', () => {
		for (const w of workers)
			for (const r of reports) {
				const p = play(w, r);
				expect(p.main.usage.total).toBeLessThan(p.main.window.window);
			}
	});
});
