// Plays the module's session for one prompt, with or without the allow rule for `npm test`:
// `--settings lab/verify.json`, acceptEdits (the terminal task's mode), the starter's instruction
// files, and Yes to every prompt.

import { referenceMemory } from '#lib/lab/setup.ts';
import { runSession, type Trace } from '#lib/sim/session/run.ts';
import type { Setup } from '#lib/sim/session/setup.ts';
import { scriptFor, settings, settingsWithout, type Check } from './examples.ts';

export const MODEL = 'claude-opus-5-5';

export function setupWith(allowTests: boolean): Setup {
	return {
		settings: { cli: allowTests ? settings : settingsWithout },
		hookResults: {},
		cwd: '/home/you/sleeper',
		home: '/home/you',
		mode: 'acceptEdits',
		trusted: true,
		memory: referenceMemory()
	};
}

export function play(check: Check, allowTests: boolean): Trace {
	return runSession(scriptFor(check), { setup: setupWith(allowTests), model: MODEL });
}

/** How often Claude Code asked you in the trace. */
export function promptCount(trace: Trace): number {
	return trace.events.filter((e) => e.kind === 'tool' && e.prompt).length;
}
