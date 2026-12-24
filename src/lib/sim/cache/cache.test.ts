// sim/cache against the docs: prompt-caching (prefix match, layers, what misses, TTLs), costs (the
// `/usage` example) and the API pricing page (multipliers, Haiku 5.5's long-prompt row).

import { describe, expect, it } from 'vitest';
import { cost, effortKeepsCache, mainTtl, price, runCache, WRITE_MULTIPLIER } from './cache.ts';
import type { Block, Event } from './cache.ts';

const start: Block[] = [
	{ id: 'system', layer: 'system', tokens: 10_000 },
	{ id: 'claude-md', layer: 'project', tokens: 2_000 }
];
const prompt = (id: string, tokens = 100): Event => ({ kind: 'append', block: { id, tokens } });
const req = (label: string, output = 500): Event => ({ kind: 'request', label, output });
const twoTurns = (between: Event[]): Event[] => [
	prompt('p1'),
	req('r1'),
	...between,
	prompt('p2'),
	req('r2')
];
const base = { model: 'claude-opus-5-6', ttl: '5m' as const, start };

describe('the prefix (prompt-caching#how-the-cache-is-organized)', () => {
	it('every request re-sends the whole context; the next one reads the previous one from the cache', () => {
		const { requests } = runCache({ ...base, events: twoTurns([]) });
		expect(requests[0]).toMatchObject({ input: 12_100, miss: 'first' });
		expect(requests[0].tokens).toEqual({ read: 0, write: 12_100, uncached: 0, output: 500 });
		// The second request: the first one's input is read, its reply and your prompt are new.
		expect(requests[1].input).toBe(12_100 + 500 + 100);
		expect(requests[1].tokens).toMatchObject({ read: 12_100, write: 600 });
		expect(requests[1].miss).toBeUndefined();
	});

	it('each model has its own cache: a switch writes everything again (#switching-models)', () => {
		const { requests } = runCache({
			...base,
			events: twoTurns([{ kind: 'model', model: 'claude-sonnet-5-6' }])
		});
		expect(requests[1]).toMatchObject({ model: 'claude-sonnet-5-6', miss: 'model' });
		expect(requests[1].tokens.read).toBe(0);
	});

	it('effort: Opus 5.5+ keeps the cache, Opus 4.7 misses (#changing-effort-level)', () => {
		expect(effortKeepsCache('claude-opus-5-6')).toBe(true);
		expect(effortKeepsCache('claude-fable-5-1')).toBe(true);
		expect(effortKeepsCache('claude-fable-5')).toBe(false);
		expect(effortKeepsCache('claude-haiku-5-5')).toBe(true);
		expect(effortKeepsCache('claude-opus-4-7')).toBe(false);
		const keep = runCache({ ...base, events: twoTurns([{ kind: 'effort', level: 'high' }]) });
		expect(keep.requests[1].tokens.read).toBe(12_100);
		const lose = runCache({
			...base,
			model: 'claude-opus-4-7',
			effort: 'xhigh',
			events: twoTurns([{ kind: 'effort', level: 'high' }])
		});
		expect(lose.requests[1]).toMatchObject({ miss: 'effort', tokens: { read: 0 } });
	});

	it('compaction reads the prefix while warm; after it the system prompt is read, the rest written', () => {
		const { requests, context } = runCache({
			...base,
			events: twoTurns([{ kind: 'compact', summary: 300 }])
		});
		const [, summarize, after] = requests;
		expect(summarize).toMatchObject({ compaction: true, tokens: { read: 12_100, write: 500 } });
		expect(summarize.tokens.output).toBe(300);
		expect(context.map((b) => b.layer)).toEqual([
			'system',
			'project',
			'conversation',
			'conversation',
			'conversation'
		]);
		// System prompt from the cache; CLAUDE.md, the summary and the new prompt written
		// (#compacting-the-conversation: the project layer is cached with the conversation).
		expect(after).toMatchObject({ miss: 'compact', tokens: { read: 10_000, write: 2_400 } });
	});

	it('DISABLE_PROMPT_CACHING: every request is uncached input (#disable-prompt-caching)', () => {
		const { requests, total, uncachedCost } = runCache({
			...base,
			disabled: true,
			events: twoTurns([])
		});
		expect(requests[1]).toMatchObject({
			miss: 'disabled',
			tokens: { read: 0, write: 0, uncached: 12_700 }
		});
		expect(total.cost).toBeCloseTo(uncachedCost, 10);
	});
});

describe('cache lifetime (prompt-caching#cache-lifetime)', () => {
	it('main conversation: 1h on a subscription, 5m with an API key', () => {
		expect(mainTtl({ billing: 'subscription' })).toEqual({ ttl: '1h', source: 'default' });
		expect(mainTtl({ billing: 'apiKey' })).toEqual({ ttl: '5m', source: 'default' });
	});

	it('order: FORCE_PROMPT_CACHING_5M > env > promptCacheTtl > ENABLE_PROMPT_CACHING_1H; other values ignored', () => {
		const all = {
			billing: 'apiKey' as const,
			force5m: true,
			env: '1h',
			setting: '5m',
			enable1h: true
		};
		expect(mainTtl(all)).toEqual({ ttl: '5m', source: 'force5m' });
		expect(mainTtl({ ...all, force5m: false })).toEqual({ ttl: '1h', source: 'env' });
		expect(mainTtl({ ...all, force5m: false, env: '30m' })).toEqual({
			ttl: '5m',
			source: 'setting'
		});
		expect(mainTtl({ billing: 'apiKey', setting: '2h', enable1h: true })).toEqual({
			ttl: '1h',
			source: 'enable1h'
		});
	});

	it('a break longer than the TTL misses; each hit resets the timer', () => {
		const brk = (ttl: '5m' | '1h', minutes: number) =>
			runCache({ ...base, ttl, events: twoTurns([{ kind: 'wait', minutes }]) }).requests[1];
		expect(brk('5m', 15)).toMatchObject({ miss: 'expired', tokens: { read: 0 } });
		expect(brk('1h', 15).tokens.read).toBe(12_100);
		// Three 4-minute gaps: each request reads and refreshes, so the 5m cache never expires.
		const steady = runCache({
			...base,
			events: [
				prompt('p1'),
				req('r1'),
				{ kind: 'wait', minutes: 4 },
				prompt('p2'),
				req('r2'),
				{ kind: 'wait', minutes: 4 },
				prompt('p3'),
				req('r3')
			]
		});
		expect(steady.requests.map((r) => r.miss)).toEqual(['first', undefined, undefined]);
	});
});

describe('prices (API pricing page)', () => {
	it('the docs’ /usage example: Sonnet 4.6, 5m writes → $0.55 (costs#using-the-usage-command)', () => {
		const t = { read: 940_000, write: 50_000, uncached: 1_200, output: 5_300 };
		expect(cost('claude-sonnet-4-6', t, '5m').toFixed(2)).toBe('0.55');
	});

	it('the 5-minute cache pays off after one read, the 1-hour cache after two', () => {
		const p = price('claude-sonnet-4-6')!;
		const sends = (n: number, ttl: '5m' | '1h') => WRITE_MULTIPLIER[ttl] + (n - 1) * p.hit;
		expect(sends(2, '5m')).toBeLessThan(2);
		expect(sends(2, '1h')).toBeGreaterThan(2);
		expect(sends(3, '1h')).toBeLessThan(3);
	});

	it('hits: 0.05× on Opus and Sonnet 5.6, 0.025× on Fable 5.2; Haiku 5.5 over 100K pays its higher row', () => {
		expect(price('claude-opus-5-6')).toEqual({ input: 4, output: 20, hit: 0.05 });
		expect(price('claude-fable-5-2')!.hit).toBe(0.025);
		expect(price('claude-haiku-5-5', 90_000)!.input).toBe(0.1);
		expect(price('claude-haiku-5-5', 120_000)!.input).toBe(0.5);
		expect(price('claude-opus-5-6[1m]')).toEqual(price('claude-opus-5-6'));
	});
});
