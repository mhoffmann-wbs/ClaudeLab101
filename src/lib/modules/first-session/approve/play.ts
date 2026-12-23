// Plays the session with your answers: each call's outcome, its prompt and your answer, whether it
// ran, where the turn stopped, and what ends up in .claude/settings.local.json.

import { decide } from '#lib/sim/permissions/decide.ts';
import {
	effectOf,
	promptFor,
	saveToLocal,
	type Answer,
	type Effect,
	type Prompt
} from '#lib/sim/permissions/prompt.ts';
import { permissionRules, resolveSettings } from '#lib/sim/settings/resolve.ts';
import type { Env, Outcome, Rule, ToolCall } from '#lib/sim/permissions/types.ts';

export type Status =
	| 'ran' // ran without asking
	| 'approved' // you answered Yes (one of them)
	| 'refused' // you answered No; the call didn't run
	| 'classifier' // after switching to auto mode: the classifier reviews it (not simulated)
	| 'notMade'; // the turn had stopped before Claude got here

export interface Step {
	call: ToolCall;
	outcome: Outcome;
	status: Status;
	prompt?: Prompt;
	answer?: Answer;
	effect?: Effect;
}

export interface Played {
	steps: Step[];
	/** `.claude/settings.local.json` after the session; undefined if nothing was saved. */
	localFile?: string;
	/** The session switched to auto mode. */
	auto: boolean;
	/** The turn stopped at this step (No without a comment, or Esc). */
	stoppedAt?: number;
}

export function play(
	calls: ToolCall[],
	answers: Record<number, Answer>,
	env: Env,
	autoAvailable: boolean
): Played {
	const steps: Step[] = [];
	let saved: string[] = [];
	let auto = false;
	let stoppedAt: number | undefined;
	calls.forEach((call, i) => {
		const outcome = decide(call, [], 'default', env);
		if (stoppedAt !== undefined) return steps.push({ call, outcome, status: 'notMade' });
		if (outcome.decision === 'allow') return steps.push({ call, outcome, status: 'ran' });
		if (auto) return steps.push({ call, outcome, status: 'classifier' });
		const prompt = promptFor(call, outcome, { mode: 'default', autoAvailable })!;
		const wanted = answers[i] ?? 'yes';
		const answer = prompt.answers.includes(wanted) ? wanted : 'yes';
		const effect = effectOf(answer, prompt);
		saved = [...saved, ...effect.saved];
		if (effect.switchesTo === 'auto') auto = true;
		if (!effect.continues) stoppedAt = i;
		steps.push({
			call,
			outcome,
			prompt,
			answer,
			effect,
			status: effect.runs ? 'approved' : 'refused'
		});
	});
	return {
		steps,
		localFile: saved.length ? saveToLocal(undefined, saved) : undefined,
		auto,
		stoppedAt
	};
}

/** The rules a later session reads, with the local file as its only settings file. */
export function localRules(localFile: string | undefined): Rule[] {
	return localFile ? permissionRules(resolveSettings({ local: localFile })) : [];
}
