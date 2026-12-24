// Plays the module's sessions: the starter's instruction files, `--settings lab/specific.json`,
// acceptEdits (the terminal task's mode). `play` runs the prompt the parts make; `mention` sends one
// `@` and nothing else, with CLAUDE_CODE_DISABLE_FILE_MENTIONS set where you chose.

import { referenceMemory } from '#lib/lab/setup.ts';
import type { Mention } from '#lib/sim/mentions/mentions.ts';
import type { LoadedMemory } from '#lib/sim/memory/load.ts';
import { runSession, toConversation, type Trace } from '#lib/sim/session/run.ts';
import type { Setup } from '#lib/sim/session/setup.ts';
import { starterFiles } from '#lib/starter/files.ts';
import { ROOT, scriptFor, settings, type Parts, type Target, type VarAt } from './examples.ts';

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

/** The repo as the session sees it, for `@` mentions. */
const files = Object.fromEntries(
	Object.entries(starterFiles).map(([path, text]) => [`${ROOT}/${path}`, text])
);

export interface Played {
	trace: Trace;
	/** Model requests: one per tool call that reached Claude Code, plus the final answer. */
	requests: number;
	/** Files the turn changed (repo-relative), in order. */
	changed: string[];
	/** Did Claude run the tests, and did the last run pass? */
	tested?: boolean;
}

export function play(parts: Parts): Played {
	const script = scriptFor(parts);
	const trace = runSession(script, { setup, model: MODEL, files });
	const steps = trace.events.filter((e) => e.kind === 'tool' || e.kind === 'say');
	const changed = toConversation(script, trace, {})
		.turns.flatMap((t) => t.changes.map((c) => c.path.replace(`${ROOT}/`, '')))
		.filter((p, i, all) => all.indexOf(p) === i);
	const tested = steps.some((e) => e.kind === 'tool' && e.call.tool === 'Bash');
	return { trace, requests: steps.length, changed, tested };
}

const DISABLE = '{ "env": { "CLAUDE_CODE_DISABLE_FILE_MENTIONS": "1" } }';

export interface Mentioned {
	mention: Mention;
	/** The instruction files the mention loaded (repo-relative). */
	memory: LoadedMemory[];
}

/** `@target` on its own, with the variable set where you chose. */
export function mention(target: Target, varAt: VarAt = 'nowhere'): Mentioned {
	const at = varAt === 'user' || varAt === 'project' ? { [varAt]: DISABLE } : {};
	const trace = runSession(
		{
			startup: [{ label: 'system', part: 'system', tokens: 4_200 }],
			summaryTokens: 2_000,
			turns: [{ id: 'mention', tokens: 4, mentions: [target], steps: [] }]
		},
		{
			setup: { ...setup, settings: { ...setup.settings, ...at } },
			model: MODEL,
			files,
			shellEnv: varAt === 'shell' ? { CLAUDE_CODE_DISABLE_FILE_MENTIONS: '1' } : undefined
		}
	);
	const prompt = trace.events.find((e) => e.kind === 'prompt')!;
	if (prompt.kind !== 'prompt') throw new Error('no prompt');
	return { mention: prompt.mentions[0], memory: prompt.memory };
}
