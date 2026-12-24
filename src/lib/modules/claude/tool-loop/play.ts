// Plays the module's session: the starter's instruction files, `--settings lab/tool-loop.json`,
// acceptEdits (the terminal task's mode), one task and what you do during the first test run.

import { referenceMemory } from '#lib/lab/setup.ts';
import { runSession, toConversation, type Trace } from '#lib/sim/session/run.ts';
import type { Setup } from '#lib/sim/session/setup.ts';
import { ROOT, interjectFor, scriptFor, settings, type StepIn, type Task } from './examples.ts';

export const MODEL = 'claude-opus-5-6';

export const setup: Setup = {
	settings: { cli: settings },
	hookResults: {},
	cwd: ROOT,
	home: '/home/you',
	mode: 'acceptEdits',
	trusted: true,
	memory: referenceMemory()
};

export interface Played {
	trace: Trace;
	/** Model requests: one per tool call that reached Claude Code, plus the final answer. */
	requests: number;
	/** Files the turn changed (repo-relative), in order. */
	changed: string[];
}

export function play(task: Task, stepIn: StepIn = 'nothing'): Played {
	const script = scriptFor(task);
	const trace = runSession(script, {
		setup,
		model: MODEL,
		interject: task === 'change' ? interjectFor(stepIn) : undefined
	});
	const requests = trace.events.filter((e) => e.kind === 'tool' || e.kind === 'say').length;
	const changed = toConversation(script, trace, {})
		.turns.flatMap((t) => t.changes.map((c) => c.path.replace(`${setup.cwd}/`, '')))
		.filter((p, i, all) => all.indexOf(p) === i);
	return { trace, requests, changed };
}
