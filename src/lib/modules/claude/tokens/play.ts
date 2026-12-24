// The lesson's session as sim/cache events, and its outcome for one setup.

import { estimateTokens } from '#lib/sim/context/budget.ts';
import { mainTtl, runCache, type Event } from '#lib/sim/cache/cache.ts';
import {
	BREAK_MINUTES,
	model,
	sonnet,
	startBlocks,
	STEP_MINUTES,
	SUMMARY_TOKENS,
	turns,
	type Setup
} from './examples.ts';

/** Per request: which turn and round it belongs to (`round` -1 = the compaction request). */
export interface Slot {
	turn: number;
	round: number;
}

export function events(between: Setup['between']): { events: Event[]; slots: Slot[] } {
	const events: Event[] = [];
	const slots: Slot[] = [];
	turns.forEach((turn, t) => {
		if (t === 1) {
			if (between === 'break') events.push({ kind: 'wait', minutes: BREAK_MINUTES });
			if (between === 'model') events.push({ kind: 'model', model: sonnet });
			if (between === 'effort') events.push({ kind: 'effort', level: 'high' });
			if (between === 'compact') {
				events.push({ kind: 'compact', summary: SUMMARY_TOKENS });
				slots.push({ turn: 1, round: -1 });
			}
		}
		events.push({ kind: 'wait', minutes: STEP_MINUTES });
		events.push({
			kind: 'append',
			block: { id: `prompt:${t}`, tokens: estimateTokens(turn.prompt), label: 'prompt' }
		});
		turn.rounds.forEach((r, i) => {
			if (i > 0) events.push({ kind: 'wait', minutes: STEP_MINUTES });
			events.push({ kind: 'request', label: `${t}.${i}`, output: r.output });
			slots.push({ turn: t, round: i });
			if (r.result)
				events.push({
					kind: 'append',
					block: { id: `result:${t}.${i}`, tokens: r.result.tokens, label: 'result' }
				});
		});
	});
	return { events, slots };
}

export function play(s: Setup) {
	const ttl = mainTtl({ billing: s.billing });
	const { events: evs, slots } = events(s.between);
	const result = runCache({
		model,
		effort: 'medium',
		ttl: ttl.ttl,
		disabled: s.disabled,
		start: startBlocks.map((b) => ({ id: b.id, layer: b.layer, tokens: b.tokens })),
		events: evs
	});
	const startTokens = startBlocks.reduce((n, b) => n + b.tokens, 0);
	const contextAtEnd = result.context.reduce((n, b) => n + b.tokens, 0);
	/** The second prompt's requests (with a compaction, its summarization request too). */
	const second = result.requests.filter((_, i) => slots[i].turn === 1);
	return {
		ttl,
		...result,
		slots,
		startTokens,
		contextAtEnd,
		secondCost: second.reduce((n, r) => n + r.cost, 0)
	};
}
