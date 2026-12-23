// Plays the module's session for one variant (which hook groups are in the settings): the setup is
// the starter's instruction files, `--settings lab/after-edits.json` with those groups, acceptEdits
// (the terminal task's mode) and run-tests.ts answering as `runResults` says.

import { referenceMemory } from '#lib/lab/setup.ts';
import { runSession, type Trace } from '#lib/sim/session/run.ts';
import type { Setup } from '#lib/sim/session/setup.ts';
import { RUN_TESTS, runResults, script, settingsWith } from './examples.ts';

export const MODEL = 'claude-opus-5-5';

export function setupWith(events: ('PostToolUse' | 'Stop')[]): Setup {
	return {
		settings: { cli: settingsWith(events) },
		hookResults: {},
		hookSequences: { [RUN_TESTS]: runResults },
		cwd: '/home/you/sleeper',
		home: '/home/you',
		mode: 'acceptEdits',
		trusted: true,
		memory: referenceMemory()
	};
}

export function play(events: readonly ('PostToolUse' | 'Stop')[]): Trace {
	return runSession(script, { setup: setupWith([...events]), model: MODEL });
}
