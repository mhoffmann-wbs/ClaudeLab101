// A first session in the sleeper repo, started with `claude --permission-mode default` and no
// settings of its own: two prompts and the tool calls Claude makes for each. `expect` is the decision
// the text claims in Manual mode; start.test.ts checks each against sim/permissions.
// Docs: permissions#permission-system (the Manual-mode table), #read-only-commands;
// tools-reference#glob-tool-behavior (on macOS and Linux, searches are Bash `find` and `grep`).
// Which calls Claude makes is up to the model; these are a plausible run, not a recording.

import type { Decision, Env, ToolCall } from '#lib/sim/permissions/types.ts';

/** The session: started in the repo root, no settings files with permission rules. */
export const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

export interface Step {
	call: ToolCall;
	expect: Decision;
}

export interface Turn {
	id: 'explore' | 'change';
	prompt: { en: string; de: string };
	steps: Step[];
}

export const turns: Turn[] = [
	{
		id: 'explore',
		prompt: { en: 'what does this project do?', de: 'was macht dieses Projekt?' },
		steps: [
			{ call: { tool: 'Read', path: 'README.md' }, expect: 'allow' },
			{ call: { tool: 'Read', path: 'package.json' }, expect: 'allow' },
			{ call: { tool: 'Bash', command: 'find src test -name "*.ts"' }, expect: 'allow' },
			{ call: { tool: 'Read', path: 'src/cabins.ts' }, expect: 'allow' },
			{ call: { tool: 'Bash', command: 'git log --oneline -5' }, expect: 'allow' }
		]
	},
	{
		id: 'change',
		prompt: {
			en: 'add a function to src/cabins.ts that counts the places in a car, then run the tests',
			de: 'füge in src/cabins.ts eine Funktion hinzu, die die Plätze eines Wagens zählt, und lass dann die Tests laufen'
		},
		steps: [
			{ call: { tool: 'Bash', command: 'grep -rn "PLACES" src test' }, expect: 'allow' },
			{ call: { tool: 'Read', path: 'src/cabins.ts' }, expect: 'allow' },
			{ call: { tool: 'Edit', path: 'src/cabins.ts' }, expect: 'ask' },
			{ call: { tool: 'Bash', command: 'npm test' }, expect: 'ask' },
			{ call: { tool: 'Bash', command: 'git diff' }, expect: 'allow' }
		]
	}
];

/** The terminal task: what to type in the starter repo. */
export const task = {
	start: 'claude --permission-mode default',
	prompt: 'what does this project do? Then run the tests.'
};
