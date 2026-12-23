// The session for this module: Manual mode in the sleeper repo, no settings of its own, and the
// calls Claude makes for one prompt. Two of them ask; you pick the answers. `nextSession` holds the
// calls the text checks in a later session, with the decision it claims after the default answers
// (Yes on the edit, "don't ask again" on the tests). approve.test.ts checks them through
// sim/permissions (decide.ts and prompt.ts). Which calls Claude makes is up to the model; these are a
// plausible run, not a recording.

import type { Answer } from '#lib/sim/permissions/prompt.ts';
import type { Decision, Env, ToolCall } from '#lib/sim/permissions/types.ts';

export const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

export const prompt = {
	en: 'add a function to src/cabins.ts that counts the places in a car, then run the tests',
	de: 'füge in src/cabins.ts eine Funktion hinzu, die die Plätze eines Wagens zählt, und lass dann die Tests laufen'
};

/** Claude's calls, in order. */
export const calls: ToolCall[] = [
	{ tool: 'Read', path: 'src/cabins.ts' },
	{ tool: 'Edit', path: 'src/cabins.ts' },
	{ tool: 'Bash', command: 'npm test 2>&1 | tail -20' },
	{ tool: 'Bash', command: 'git diff' }
];

/** The answers the lesson starts with, per call index that asks. */
export const defaultAnswers: Record<number, Answer> = { 1: 'yes', 2: 'yesSave' };

export interface Probe {
	call: ToolCall;
	/** The decision in the next session, after the default answers. */
	expect: Decision;
}

/** A later session in the same repo, with the rules the default answers saved. */
export const nextSession: Probe[] = [
	{ call: { tool: 'Bash', command: 'npm test' }, expect: 'allow' },
	{ call: { tool: 'Bash', command: 'npm test -- test/cabins.test.ts' }, expect: 'allow' },
	{ call: { tool: 'Bash', command: 'git status && npm test' }, expect: 'allow' },
	{ call: { tool: 'Bash', command: 'npm run seatmap -- 4' }, expect: 'ask' },
	{ call: { tool: 'Edit', path: 'src/cabins.ts' }, expect: 'ask' }
];

/** The terminal task: what to type in the starter repo. */
export const task = {
	prompt: 'run the tests'
};
