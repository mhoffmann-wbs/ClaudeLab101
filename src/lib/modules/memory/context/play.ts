// Plays the lesson's session up to a step: each step adds to the context; before a step that isn't
// startup content, auto-compaction runs if the context has reached the window's trigger
// (model-config#compaction-near-400k-on-a-1m-model); `/compact` after a step compacts there.
// What reloads and what is summarized away comes from sim/context's `compact`.

import {
	compact,
	usage,
	wouldCompact,
	type CompactWindow,
	type ContextItem
} from '#lib/sim/context/budget.ts';
import { SUMMARY_TOKENS, type Step } from './examples.ts';

export interface Compaction {
	/** Before this step index (auto) or after it (manual). */
	at: number;
	kind: 'auto' | 'manual';
	tokensBefore: number;
	/** The ids of the steps it summarized away. */
	dropped: string[];
}

export interface Played {
	/** The items in context now, with the step id as label (or `summary`). */
	items: ContextItem[];
	compactions: Compaction[];
	total: number;
}

export function play(
	steps: Step[],
	upto: number,
	win: CompactWindow,
	manual: ReadonlySet<number> = new Set()
): Played {
	let items: ContextItem[] = [];
	const compactions: Compaction[] = [];
	const run = (at: number, kind: Compaction['kind']) => {
		const before = items;
		items = compact(items, SUMMARY_TOKENS);
		compactions.push({
			at,
			kind,
			tokensBefore: usage(before).total,
			dropped: before.filter((i) => !items.includes(i) && i.part !== 'summary').map((i) => i.label)
		});
	};
	steps.slice(0, upto).forEach((step, i) => {
		if (!step.startup && wouldCompact(items, win)) run(i, 'auto');
		items = [
			...items,
			{ label: step.id, part: step.part, tokens: step.tokens, startup: step.startup }
		];
		if (manual.has(i)) run(i, 'manual');
	});
	return { items, compactions, total: usage(items).total };
}
