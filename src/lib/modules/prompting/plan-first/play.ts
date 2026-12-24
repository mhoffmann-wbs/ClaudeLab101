// Plays an approach: the starter's instruction files, `--settings lab/plan-first.json`, acceptEdits.
// With /rewind or /clear the approach is two runs of sim/session: the first attempt, then the better
// prompt on the files as the command left them (sim/session/checkpoints: `rewind` to the first
// prompt with Restore code and conversation; /clear keeps the files and starts with an empty context).

import { referenceMemory } from '#lib/lab/setup.ts';
import { currentFiles, rewind, type Files } from '#lib/sim/session/checkpoints.ts';
import { runSession, toConversation, type Script, type Trace } from '#lib/sim/session/run.ts';
import type { Setup } from '#lib/sim/session/setup.ts';
import { starterFiles } from '#lib/starter/files.ts';
import { ROOT, paths, scriptsFor, settings, type Approach } from './examples.ts';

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

const rel = (p: string) => p.replace(`${ROOT}/`, '');
const abs = (p: string) => `${ROOT}/${p}`;
/** The three files the task touches, as the starter has them. */
export const startFiles: Record<string, string> = Object.fromEntries(
	Object.values(paths).map((p) => [abs(p), starterFiles[p]])
);

/** The files that exist (a conversation starts from those). */
const present = (files: Files): Record<string, string> =>
	Object.fromEntries(Object.entries(files).filter((e): e is [string, string] => e[1] !== null));

/** What happened between the two runs. */
export type Gap = { kind: 'rewind'; restored: string[] } | { kind: 'clear'; kept: string[] };

export interface Played {
	runs: { script: Script; trace: Trace }[];
	gap?: Gap;
	/** Model requests over all runs. */
	requests: number;
	/** Claude's Edit calls over all runs. */
	edits: number;
	/** Tokens in the context at the end. */
	endContext: number;
	/** Is the straight-in attempt (two new columns) still in the context at the end? */
	firstAttemptInContext: boolean;
	/** The task's files at the end (repo-relative → text). */
	files: Record<string, string | null>;
}

export function play(approach: Approach): Played {
	const scripts = scriptsFor(approach);
	const runs: Played['runs'] = [];
	let files: Files = { ...startFiles };
	let gap: Gap | undefined;
	scripts.forEach((script, i) => {
		if (i === 1) {
			const conv = toConversation(runs[0].script, runs[0].trace, startFiles);
			if (approach === 'rewind') {
				const r = rewind(conv, 0, 'codeAndConversation');
				files = r.files;
				gap = {
					kind: 'rewind',
					restored: r.outcomes.filter((o) => o.verdict === 'restored').map((o) => rel(o.path))
				};
			} else {
				files = currentFiles(conv);
				gap = {
					kind: 'clear',
					kept: Object.values(paths).filter((p) => files[abs(p)] !== startFiles[abs(p)])
				};
			}
		}
		const trace = runSession(script, { setup, model: MODEL });
		runs.push({ script, trace });
		files = currentFiles(toConversation(script, trace, present(files)));
	});
	const steps = runs.flatMap((r) =>
		r.trace.events.filter((e) => e.kind === 'tool' || e.kind === 'say')
	);
	const last = runs.at(-1)!.trace.events.at(-1)!;
	return {
		runs,
		gap,
		requests: steps.length,
		edits: steps.filter((e) => e.kind === 'tool' && e.call.tool === 'Edit').length,
		endContext: last.context.total,
		firstAttemptInContext: last.items.some((i) => i.label === 'first'),
		files: Object.fromEntries(Object.entries(files).map(([p, t]) => [rel(p), t]))
	};
}
