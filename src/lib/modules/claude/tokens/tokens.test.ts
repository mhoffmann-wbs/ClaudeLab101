// Pins what claude/tokens claims, through sim/cache (play.ts).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { price } from '#lib/sim/cache/cache.ts';
import { model, sonnet, start, terminal, tries, turns } from './examples.ts';
import { play } from './play.ts';

describe('claude/tokens', () => {
	const base = play(start);

	it('two prompts, eight requests: one per tool round', () => {
		expect(turns.map((t) => t.rounds.length)).toEqual([4, 4]);
		expect(base.requests).toHaveLength(8);
	});

	it('about 5K before you type, about 11K at the end, but over 60K input tokens sent', () => {
		expect(base.startTokens).toBeGreaterThan(4_500);
		expect(base.startTokens).toBeLessThan(5_500);
		expect(Math.round(base.contextAtEnd / 1000)).toBe(11);
		expect(base.total.input).toBeGreaterThan(60_000);
		expect(base.total.input).toBeLessThan(65_000);
	});

	it('every request after the first reads the previous one from the cache', () => {
		expect(base.requests.map((r) => r.miss)).toEqual(['first', ...Array(7).fill(undefined)]);
		for (let i = 1; i < 8; i++)
			expect(base.requests[i].tokens.read).toBe(base.requests[i - 1].input);
	});

	it('without the cache the same session costs about twice as much', () => {
		const off = play({ ...start, disabled: true });
		expect(off.total.cost).toBeCloseTo(base.uncachedCost, 10);
		expect(off.total.cost / base.total.cost).toBeGreaterThan(1.9);
		expect(off.total.cost / base.total.cost).toBeLessThan(2.2);
	});

	it('output: under 4% of the tokens, about a third of the cost; five times the input price', () => {
		const p = price(model)!;
		expect(p.output / p.input).toBe(5);
		const all = base.total.input + base.total.output;
		expect(base.total.output / all).toBeLessThan(0.04);
		const outputCost = (base.total.output * p.output) / 1e6;
		expect(outputCost / base.total.cost).toBeGreaterThan(0.3);
		expect(outputCost / base.total.cost).toBeLessThan(0.36);
	});

	it('try: a 15-minute break: the subscription’s 1h cache holds, the API key’s 5m cache expired', () => {
		const sub = play(tries.breakSubscription);
		expect(sub.ttl.ttl).toBe('1h');
		expect(sub.requests[4].miss).toBeUndefined();
		const api = play(tries.breakApiKey);
		expect(api.ttl.ttl).toBe('5m');
		expect(api.requests[4]).toMatchObject({ miss: 'expired', tokens: { read: 0 } });
		expect(api.requests[4].tokens.write).toBe(api.requests[4].input);
		// About six times what the same request costs with the cache warm.
		const warm = play({ ...start, billing: 'apiKey' }).requests[4].cost;
		expect(Math.round(api.requests[4].cost / warm)).toBe(6);
	});

	it('try: /model sonnet: half the price per token, yet the second prompt costs more', () => {
		expect(price(sonnet)!.input * 2).toBe(price(model)!.input);
		const p = play(tries.sonnet);
		expect(p.requests[4]).toMatchObject({ model: sonnet, miss: 'model', tokens: { read: 0 } });
		expect(p.secondCost).toBeGreaterThan(base.secondCost);
	});

	it('try: /effort high on Opus 5.6 keeps the cache', () => {
		const p = play(tries.effort);
		expect(p.requests.map((r) => r.miss)).toEqual(base.requests.map((r) => r.miss));
	});

	it('try: /compact reads the conversation from the cache, but its summary is output; here it costs more than it saves', () => {
		const p = play(tries.compact);
		const summarize = p.requests[4];
		expect(summarize.compaction).toBe(true);
		expect(summarize.tokens.read).toBe(base.requests[3].input);
		expect(summarize.tokens.output).toBe(1_500);
		// The next request reads only the system prompt layer: CLAUDE.md and the rest are written.
		expect(p.requests[5]).toMatchObject({ miss: 'compact' });
		expect(p.requests[5].tokens.read).toBe(4_200 + 280 + 450);
		expect(p.contextAtEnd).toBeLessThan(base.contextAtEnd);
		expect(p.total.cost).toBeGreaterThan(base.total.cost);
	});

	it('terminal task: the start command is in both texts', () => {
		for (const lang of ['en', 'de'])
			expect(readFileSync(resolve(import.meta.dirname, `content.${lang}.md`), 'utf8')).toContain(
				`start="${terminal.start}"`
			);
	});
});
