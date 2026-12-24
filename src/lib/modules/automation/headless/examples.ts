// automation/headless: a nightly job in `sleeper` runs `claude -p` to run the tests and write a
// one-line summary to logs/test-summary.txt. The command line is editable; the calls Claude makes are
// fixed. headless.test.ts pins what the text claims through sim/headless (play.ts).
// Docs: headless#auto-approve-tools, headless#get-structured-output,
// headless#start-faster-with-bare-mode (cited in sim/headless).

import type { CallResult } from '#lib/sim/headless/run.ts';
import type { Env, ToolCall } from '#lib/sim/permissions/types.ts';

export const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
export const SUMMARY = 'logs/test-summary.txt';

export const prompt = `Run npm test, then write a one-line summary with the result and the latest commit to ${SUMMARY}`;

/** The command the lesson starts with. */
export const command = `claude -p "${prompt}" --allowedTools "Bash(npm test)" --output-format json`;

/** What Claude does for the prompt. */
export const calls: ToolCall[] = [
	{ tool: 'Bash', command: 'npm test' },
	{ tool: 'Bash', command: 'git log -1 --oneline' },
	{ tool: 'Write', path: `${env.cwd}/${SUMMARY}` }
];

const LINE =
	'npm test: 16 passed, 0 failed; latest commit: sleeper 0.4: routes, cabins, fares, seat maps';

/** Claude's final answer, from what ran. */
export function answer(results: CallResult[]): string {
	const [test, , write] = results.map((r) => r.status === 'runs');
	const line = test ? LINE : 'npm test: not run (permission denied)';
	const head = test
		? 'All 16 tests pass.'
		: 'I couldn’t run npm test: permission to run it was denied.';
	return write
		? `${head} I wrote the summary to ${SUMMARY}: ${line}`
		: `${head} I couldn’t write ${SUMMARY}: permission to use Write was denied. The summary would be: ${line}`;
}

/** The TryThis edits of the command. */
export const tries = {
	writeRule: command.replace('"Bash(npm test)"', '"Bash(npm test)" "Write(logs/**)"'),
	editRule: command.replace('"Bash(npm test)"', '"Bash(npm test)" "Edit(logs/**)"'),
	acceptEdits: command.replace('--allowedTools "Bash(npm test)"', '--permission-mode acceptEdits'),
	dontAsk: command.replace('--allowedTools', '--permission-mode dontAsk --allowedTools'),
	bare: command.replace('claude -p', 'claude --bare -p')
};

/** The terminal task runs the lesson's command, then the fixed one. */
export const terminalCommand = command;
export const fixedCommand = tries.editRule;
