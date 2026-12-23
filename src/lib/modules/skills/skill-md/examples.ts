// skills/skill-md: the starter's `.claude/skills/quote/SKILL.md` (editable in the lesson), four
// messages that invoke it, and later skills that compete for the space after a compaction.
// skill-md.test.ts pins what the text claims through sim/skills.
// Docs: skills#getting-started, #frontmatter-reference, #control-who-invokes-a-skill,
// #where-you-write-the-skills-name, #pass-arguments-to-skills, #inject-dynamic-context,
// #pre-approve-tools-for-a-skill, #skill-content-lifecycle.

import { starterFiles } from '#lib/starter/files.ts';

export const SKILL_PATH = '.claude/skills/quote/SKILL.md';
export const SKILL_DIR = 'quote';

/** The skill as the starter has it. */
export const skillFile = starterFiles[SKILL_PATH];

/** The one injected command and its output in the starter (pinned by running it). */
export const ROUTES_COMMAND = 'node scripts/quote.ts --routes';
export const ROUTES_OUTPUT = `NT401  Hamburg → Vienna, 20:14–09:32, 1160 km
NT415  Brussels → Prague, 19:05–08:47, 1010 km
NT432  Zurich → Rome, 21:40–09:15, 940 km
`;

export type MessageId = 'direct' | 'oneArg' | 'ask' | 'permission';

export interface Message {
	id: MessageId;
	text: string;
	/** The arguments Claude passes when it invokes the skill itself (an example: Claude chooses). */
	claudeArgs?: string;
}

export const messages: Message[] = [
	{ id: 'direct', text: '/quote NT401 couchette 2' },
	{ id: 'oneArg', text: '/quote NT401' },
	{ id: 'ask', text: 'What do two sleeper places on NT415 cost?', claudeArgs: 'NT415 sleeper 2' },
	{
		id: 'permission',
		text: 'price NT432 for four in seats with /quote',
		claudeArgs: 'NT432 seat 4'
	}
];

/** Each skill you invoke after /quote in the compaction panel: bigger than the 5,000-token cap. */
export const LATER_SKILL_TOKENS = 8_000;
export const MAX_LATER = 6;

/** The TryThis edits. */
export const tries = {
	manualOnly: skillFile.replace('allowed-tools:', 'disable-model-invocation: true\nallowed-tools:'),
	noAllowedTools: skillFile.replace(/^allowed-tools: .*\n/m, '')
};

export const terminalPrompt = '/quote NT401 couchette 2';
