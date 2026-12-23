// Everything the lesson shows for one setup, through sim/models (and sim/context for compaction).

import { compactWindow } from '#lib/sim/context/budget.ts';
import {
	ALIASES,
	contextWindow,
	effortLevels,
	parseModel,
	sessionEffort,
	sessionModel,
	thinkingCanBeOff
} from '#lib/sim/models/models.ts';
import type { Setup } from './examples.ts';

const KNOWN = new Set([...Object.keys(ALIASES), 'default', 'opusplan']);

/** A value this lesson can't resolve (a typo, an unknown ID). */
function unknown(value: string): boolean {
	const v = value.trim().replace(/\[1m\]$/, '');
	return !!v && !KNOWN.has(v) && !parseModel(v);
}

export function play(s: Setup) {
	const run = sessionModel({
		account: s.account,
		setting: s.setting,
		flag: s.flag,
		slash: s.slash
	});
	const model = run.model;
	const compact = compactWindow({ model, disable1M: s.disable1M });
	return {
		run,
		model,
		unknown: unknown(run.value),
		window: contextWindow(model, s.disable1M),
		compact,
		levels: effortLevels(model),
		effort: sessionEffort(model, { flag: s.effort || undefined }),
		thinkingOff: thinkingCanBeOff(model)
	};
}
