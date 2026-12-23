// The instruction files of one Night Train session and the tool calls the lesson can make. The
// project's CLAUDE.md and migrations/CLAUDE.md are the starter repo's own; the user and local files
// exist only on "your" machine, so they live here. claude-md.test.ts checks every claim against
// sim/memory. Docs: memory#choose-where-to-put-claude-md-files, memory#how-claude-md-files-load.

import type { Touch } from '#lib/sim/memory/load.ts';

export const home = '/home/you';
export const repo = '/home/you/sleeper';

/** Files outside the starter repo, or not committed to it, by absolute path. */
export const ownFiles: Record<string, string> = {
	'/home/you/.claude/CLAUDE.md': String.raw`# My preferences

- Before you change code, say in two sentences what you are about to do.`,
	'/home/you/sleeper/CLAUDE.local.md': String.raw`# My notes for sleeper

- I am working on couchette fares this week. Ask before you touch seat maps.`
};

/** Where you can start Claude Code. */
export const starts = [repo, `${repo}/migrations`] as const;

/** The calls the lesson offers, in the order the buttons show them. */
export const calls: Touch[] = [
	{ tool: 'Read', path: `${repo}/src/fares.ts` },
	{ tool: 'Read', path: `${repo}/migrations/002_bookings.sql` },
	{ tool: 'Write', path: `${repo}/migrations/003_pets.sql` },
	{ tool: 'Read', path: `${repo}/migrations/CLAUDE.md` }
];

/** The terminal task. */
export const task = {
	prompt: 'Read migrations/002_bookings.sql and tell me which table it creates.'
};
