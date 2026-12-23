// Decides the module's calls through sim/permissions: explore in plan mode, code and commit in the
// mode the approval option switches to.

import { decide } from '#lib/sim/permissions/decide.ts';
import { rulesOf } from '#lib/sim/permissions/rules.ts';
import type { Env, Mode, Outcome, Rule, ToolCall } from '#lib/sim/permissions/types.ts';
import { choices, type Choice } from './examples.ts';

export const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

export function modeAfter(choice: Choice): Mode {
	return choices.find((c) => c.id === choice)!.mode;
}

/** `rules` are parsed rules, or allow rule texts (as the tests give them). `phase` is 'explore' (before the approval prompt, so plan mode) or 'after'. */
export function decideIn(
	call: ToolCall,
	rules: Rule[] | string[],
	phase: 'explore' | 'after',
	choice: Choice
): Outcome {
	const mode = phase === 'explore' ? 'plan' : modeAfter(choice);
	const list =
		typeof rules[0] === 'string'
			? rulesOf({ allow: rules as string[] }, 'project')
			: (rules as Rule[]);
	return decide(call, list, mode, env);
}
