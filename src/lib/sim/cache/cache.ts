// The prompt cache: every request re-sends the whole context, the API reads the unchanged start of it
// (the prefix) from the cache and writes the rest, and some actions make the next request miss.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - prompt-caching#how-the-cache-is-organized: each turn's request re-sends the system prompt, project
//   context and conversation; the prefix match is exact, so a change anywhere recomputes everything
//   after it. Layers: system prompt (tool definitions), project context (CLAUDE.md, auto memory,
//   unscoped rules), conversation. Each model has its own cache.
// - #changing-effort-level, #models-that-keep-cached-context-when-effort-changes: an effort change
//   misses on most models; Fable 5.1+, Opus 5.5+, Sonnet 5.5+ and Haiku 5.5 keep the cache with an
//   API key or a Claude subscription (the only access this simulator models).
// - #compacting-the-conversation: the summarization request reads the prefix while the cache is warm;
//   afterwards the system prompt is read from the cache, project context and the summary are written
//   again (the project layer is cached together with the conversation).
// - #cache-lifetime, #which-ttl-each-request-gets, #choose-the-ttl-yourself: each hit resets the timer;
//   main conversation: 1h on a subscription within plan usage, else 5m; FORCE_PROMPT_CACHING_5M >
//   CLAUDE_CODE_PROMPT_CACHE_TTL > promptCacheTtl > ENABLE_PROMPT_CACHING_1H > default; values other
//   than `5m`/`1h` are ignored.
// - #disable-prompt-caching: DISABLE_PROMPT_CACHING=1 sends every request uncached.
// - costs#why-usage-climbs-in-a-long-session: each tool round is another request carrying the history.
// Prices: platform.claude.com/docs/en/about-claude/pricing (model pricing, prompt caching: 5m write
// 1.25×, 1h write 2×, hits 0.05× on Opus/Sonnet 5.5 and 5.6, 0.025× on Fable 5.1/5.2, 0.1× otherwise;
// Haiku 5.5 over 100K prompt tokens pays its higher row).
//
// Left out: other providers and gateways, fast mode, MCP and plugin changes, deny rules, images,
// upgrades, resumed sessions, the minimum cacheable length, subagents' own caches, idle compaction,
// data residency, batch pricing, `modelPricing`. Every new input token is written to the cache (Claude
// Code marks the end of each request); `uncached` is non-zero only with caching disabled. Prices are
// list prices per million tokens; `/usage` shows an estimate, and a subscription isn't billed per token.

import { parseModel } from '#lib/sim/models/models.ts';

export type Layer = 'system' | 'project' | 'conversation';

export interface Block {
	/** Identity: two blocks match when their ids match. */
	id: string;
	layer: Layer;
	tokens: number;
	label?: string;
}

export type Ttl = '5m' | '1h';
export type Billing = 'subscription' | 'apiKey';

export const TTL_MINUTES: Record<Ttl, number> = { '5m': 5, '1h': 60 };

export interface TtlInput {
	billing: Billing;
	/** FORCE_PROMPT_CACHING_5M=1 */
	force5m?: boolean;
	/** CLAUDE_CODE_PROMPT_CACHE_TTL */
	env?: string;
	/** `promptCacheTtl` */
	setting?: string;
	/** ENABLE_PROMPT_CACHING_1H=1 */
	enable1h?: boolean;
}

export type TtlSource = 'force5m' | 'env' | 'setting' | 'enable1h' | 'default';

const asTtl = (v: string | undefined): Ttl | undefined =>
	v === '5m' || v === '1h' ? v : undefined;

/** The main conversation's TTL (#choose-the-ttl-yourself). */
export function mainTtl(input: TtlInput): { ttl: Ttl; source: TtlSource } {
	if (input.force5m) return { ttl: '5m', source: 'force5m' };
	const env = asTtl(input.env);
	if (env) return { ttl: env, source: 'env' };
	const setting = asTtl(input.setting);
	if (setting) return { ttl: setting, source: 'setting' };
	if (input.enable1h) return { ttl: '1h', source: 'enable1h' };
	return { ttl: input.billing === 'subscription' ? '1h' : '5m', source: 'default' };
}

/** #models-that-keep-cached-context-when-effort-changes (API key or subscription). */
export function effortKeepsCache(model: string): boolean {
	const m = parseModel(model);
	if (!m) return false;
	if (m.family === 'fable') return m.version >= 5.1;
	if (m.family === 'haiku') return m.version >= 5.5;
	return m.version >= 5.5;
}

export interface Price {
	/** $ per million base input tokens */
	input: number;
	output: number;
	/** cache hit multiplier on `input` */
	hit: number;
}

/** List prices from the API pricing page (per MTok). */
const PRICES: Record<string, Price> = {
	'claude-fable-5-2': { input: 8, output: 40, hit: 0.025 },
	'claude-fable-5-1': { input: 10, output: 50, hit: 0.025 },
	'claude-fable-5': { input: 10, output: 50, hit: 0.1 },
	'claude-opus-5-6': { input: 4, output: 20, hit: 0.05 },
	'claude-opus-5-5': { input: 4, output: 20, hit: 0.05 },
	'claude-opus-5': { input: 5, output: 25, hit: 0.1 },
	'claude-opus-4-8': { input: 5, output: 25, hit: 0.1 },
	'claude-opus-4-7': { input: 5, output: 25, hit: 0.1 },
	'claude-opus-4-6': { input: 5, output: 25, hit: 0.1 },
	'claude-sonnet-5-6': { input: 2, output: 10, hit: 0.05 },
	'claude-sonnet-5-5': { input: 2, output: 10, hit: 0.05 },
	'claude-sonnet-5': { input: 2, output: 10, hit: 0.1 },
	'claude-sonnet-4-6': { input: 3, output: 15, hit: 0.1 },
	'claude-haiku-5-5': { input: 0.1, output: 0.5, hit: 0.1 },
	'claude-haiku-4-5': { input: 1, output: 5, hit: 0.1 }
};
const HAIKU_LONG: Price = { input: 0.5, output: 2.5, hit: 0.1 };

/** A request's price row; Haiku 5.5 over 100K prompt tokens pays the higher one. */
export function price(model: string, promptTokens = 0): Price | undefined {
	const id = model.replace(/\[1m\]$/, '');
	if (id === 'claude-haiku-5-5' && promptTokens > 100_000) return HAIKU_LONG;
	return PRICES[id];
}

export const WRITE_MULTIPLIER: Record<Ttl, number> = { '5m': 1.25, '1h': 2 };

export interface Tokens {
	/** Served from the cache. */
	read: number;
	/** Processed and written to the cache. */
	write: number;
	/** Processed, not cached (caching disabled). */
	uncached: number;
	output: number;
}

/** Dollars for one request at list price. */
export function cost(model: string, t: Tokens, ttl: Ttl): number {
	const p = price(model, t.read + t.write + t.uncached);
	if (!p) return 0;
	return (
		(t.read * p.input * p.hit +
			t.write * p.input * WRITE_MULTIPLIER[ttl] +
			t.uncached * p.input +
			t.output * p.output) /
		1e6
	);
}

// ---- A session as events ----------------------------------------------------------------------

export type Event =
	/** Append a block to the conversation (your prompt, a tool result). */
	| { kind: 'append'; block: Omit<Block, 'layer'> }
	/** Send the context; Claude's reply (text, tool call, thinking) is appended as one block. */
	| { kind: 'request'; label: string; output: number }
	| { kind: 'wait'; minutes: number }
	| { kind: 'model'; model: string }
	| { kind: 'effort'; level: string }
	/** `/compact`: a summarization request, then system + reloaded project context + the summary. */
	| { kind: 'compact'; summary: number };

/** Why a request read less than the context it shared with the previous one. */
export type Miss = 'first' | 'expired' | 'model' | 'effort' | 'compact' | 'disabled';

export interface RequestRecord {
	label: string;
	model: string;
	/** Minutes since the session started. */
	at: number;
	/** Every input token sent: the whole context. */
	input: number;
	tokens: Tokens;
	miss?: Miss;
	cost: number;
	/** The summarization request of a compaction. */
	compaction?: boolean;
}

export interface SessionInput {
	model: string;
	effort?: string;
	ttl: Ttl;
	/** DISABLE_PROMPT_CACHING=1 */
	disabled?: boolean;
	/** System prompt and project context, in order. */
	start: Block[];
	events: Event[];
}

interface Entry {
	key: string;
	ids: string[];
	expires: number;
}

export interface SessionResult {
	requests: RequestRecord[];
	/** The context after the last event. */
	context: Block[];
	total: {
		input: number;
		read: number;
		write: number;
		uncached: number;
		output: number;
		cost: number;
	};
	/** The same requests with caching disabled. */
	uncachedCost: number;
}

export function runCache(s: SessionInput): SessionResult {
	let model = s.model;
	let effort = s.effort ?? '';
	let at = 0;
	let context: Block[] = [...s.start];
	let epoch = 0;
	let pending: Miss | undefined;
	const entries: Entry[] = [];
	const requests: RequestRecord[] = [];
	const ttlMin = TTL_MINUTES[s.ttl];
	let lastRequestAt: number | undefined;

	// Effort is part of the cache key unless the model keeps the cache across effort changes.
	const key = () => (effortKeepsCache(model) ? model : `${model}|${effort}`);

	function send(label: string, output: number, compaction = false): void {
		const ids = context.map((b) => b.id);
		const input = context.reduce((n, b) => n + b.tokens, 0);
		let read = 0;
		let miss: Miss | undefined = pending;
		if (s.disabled) miss = lastRequestAt === undefined ? 'first' : 'disabled';
		else {
			let best: Entry | undefined;
			let bestLen = 0;
			let expiredLen = 0;
			for (const e of entries) {
				if (e.key !== key()) continue;
				let n = 0;
				while (n < e.ids.length && n < ids.length && e.ids[n] === ids[n]) n++;
				if (e.expires < at) expiredLen = Math.max(expiredLen, n);
				else if (n > bestLen) [best, bestLen] = [e, n];
			}
			read = context.slice(0, bestLen).reduce((n, b) => n + b.tokens, 0);
			if (best) best.expires = at + ttlMin;
			if (lastRequestAt === undefined) miss = 'first';
			else if (!miss && expiredLen > bestLen) miss = 'expired';
			entries.push({ key: key(), ids, expires: at + ttlMin });
		}
		const tokens: Tokens = s.disabled
			? { read: 0, write: 0, uncached: input, output }
			: { read, write: input - read, uncached: 0, output };
		requests.push({
			label,
			model,
			at,
			input,
			tokens,
			miss,
			cost: cost(model, tokens, s.ttl),
			...(compaction ? { compaction } : {})
		});
		pending = undefined;
		lastRequestAt = at;
	}

	for (const ev of s.events) {
		switch (ev.kind) {
			case 'append':
				context.push({ ...ev.block, layer: 'conversation' });
				break;
			case 'request':
				send(ev.label, ev.output);
				context.push({
					id: `reply:${requests.length}`,
					layer: 'conversation',
					tokens: ev.output,
					label: ev.label
				});
				break;
			case 'wait':
				at += ev.minutes;
				break;
			case 'model':
				if (ev.model !== model) [model, pending] = [ev.model, 'model'];
				break;
			case 'effort':
				if (ev.level !== effort) {
					if (!effortKeepsCache(model)) pending = 'effort';
					effort = ev.level;
				}
				break;
			case 'compact': {
				send('Compaction summary', ev.summary, true);
				epoch++;
				context = [
					...context.filter((b) => b.layer === 'system'),
					...context
						.filter((b) => b.layer === 'project')
						.map((b) => ({ ...b, id: `${b.id}#${epoch}` })),
					{
						id: `summary:${epoch}`,
						layer: 'conversation',
						tokens: ev.summary,
						label: 'Summary'
					}
				];
				pending = 'compact';
				break;
			}
		}
	}

	const total = { input: 0, read: 0, write: 0, uncached: 0, output: 0, cost: 0 };
	let uncachedCost = 0;
	for (const r of requests) {
		total.input += r.input;
		total.read += r.tokens.read;
		total.write += r.tokens.write;
		total.uncached += r.tokens.uncached;
		total.output += r.tokens.output;
		total.cost += r.cost;
		uncachedCost += cost(
			r.model,
			{ read: 0, write: 0, uncached: r.input, output: r.tokens.output },
			s.ttl
		);
	}
	return { requests, context, total, uncachedCost };
}
