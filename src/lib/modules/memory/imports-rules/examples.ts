// The instruction files of the imports-and-rules lesson. The rules are the starter repo's own
// (.claude/rules/); CLAUDE.md is the repo's with an import added, CLAUDE.local.md imports a file from
// your home directory. imports-rules.test.ts checks every claim against sim/memory.
// Docs: memory#import-additional-files, memory#organize-rules-with-claude/rules/,
// memory#path-specific-rules.

import type { Touch } from '#lib/sim/memory/load.ts';
import { starterFiles } from '#lib/starter/files.ts';

export const home = '/home/you';
export const repo = '/home/you/sleeper';

/** The import lines added to the repo's CLAUDE.md in this lesson. */
export const addedImport = String.raw`
## Layout

- See @README.md for the folders and the npm scripts.
`;

/** The files you can edit, by path inside the repo, as the lesson starts. */
export const editable: Record<string, string> = {
	'CLAUDE.md': starterFiles['CLAUDE.md'] + addedImport,
	'CLAUDE.local.md': String.raw`# My notes for sleeper

- @~/.claude/sleeper-notes.md
`,
	'.claude/rules/testing.md': starterFiles['.claude/rules/testing.md'],
	'.claude/rules/fares.md': starterFiles['.claude/rules/fares.md']
};

/** Your file outside the repo that CLAUDE.local.md imports. */
export const notes = {
	path: '/home/you/.claude/sleeper-notes.md',
	text: String.raw`- Keep each change small: I review every diff before I commit.
`
};

/** The calls the lesson offers. */
export const calls: Touch[] = [
	{ tool: 'Read', path: `${repo}/src/routes.ts` },
	{ tool: 'Read', path: `${repo}/src/fares.ts` },
	{ tool: 'Read', path: `${repo}/src/legacy/tariff.cjs` },
	{ tool: 'Edit', path: `${repo}/test/fares.test.ts` }
];

/** The terminal task. */
export const task = {
	prompt: 'How many cents per km does src/fares.ts charge for a sleeper?'
};
