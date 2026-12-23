// skills/output-styles: the starter's `.claude/output-styles/timetable.md` (editable in the lesson),
// how you pick it, the model and when you switch. output-styles.test.ts pins what the text claims
// through sim/styles.
// Docs: output-styles#change-your-output-style, #create-a-custom-output-style, #frontmatter,
// #how-output-styles-work; prompt-caching#changing-output-style.

import { starterFiles } from '#lib/starter/files.ts';

export const STYLE_PATH = '.claude/output-styles/timetable.md';
export const STYLE_FILE_NAME = 'timetable.md';

/** The style as the starter has it. */
export const styleFile = starterFiles[STYLE_PATH];

/** The models the lesson offers: one on the shorter system prompt, one on the full one. */
export const models = ['claude-opus-5-5', 'claude-sonnet-4-6'] as const;
export type Model = (typeof models)[number];

/** CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT: unset, or the two values the docs give. */
export const simpleValues = ['', '1', '0'] as const;
export type Simple = (typeof simpleValues)[number];

export const start = {
	how: 'command' as 'command' | 'setting',
	value: 'timetable',
	model: 'claude-opus-5-5' as Model,
	simple: '' as Simple,
	when: 'start' as 'start' | 'switch'
};

/** The TryThis edits. */
export const tries = {
	noKeep: styleFile.replace(/^keep-coding-instructions: true\n/m, '')
};

export const terminalCommand = '/output-style timetable';
export const terminalPrompt = 'Which routes do we run, and when do they leave?';
