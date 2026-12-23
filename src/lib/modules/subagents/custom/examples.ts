// subagents/custom: the starter's `.claude/agents/fare-reviewer.md` (editable in the lesson), an
// optional user-level file with the same name, the main session's mode and foreground/background.
// custom.test.ts pins what the text claims through sim/agents.
// Docs: sub-agents#write-subagent-files, #frontmatter-reference, #choose-the-subagent-scope,
// #restrict-which-tools-a-subagent-can-use, #permission-modes, #choose-a-model.

import type { AgentMode } from '#lib/sim/agents/mode.ts';
import { starterFiles } from '#lib/starter/files.ts';

export const PROJECT_PATH = '.claude/agents/fare-reviewer.md';
export const USER_PATH = '~/.claude/agents/fare-reviewer.md';

/** The project file, as the starter has it. */
export const projectFile = starterFiles[PROJECT_PATH];

/** A personal file with the same name (not in the starter). */
export const userFile = `---
name: fare-reviewer
description: Quick fare checks.
tools: Read, Grep
model: haiku
---

Look over the fare code and say what looks wrong.
`;

export const MAIN_MODEL = 'claude-opus-5-5';

export const mainModes: AgentMode[] = ['default', 'acceptEdits', 'plan'];

/** The TryThis edits. */
export const tries = {
	misspelled: projectFile.replace(
		'tools: Read, Grep, Glob, Bash',
		'tools: Read, Grep, Glob, Bash\ndisallowed-tools: Bash'
	),
	noDescription: projectFile.replace(/^description: .*\n/m, ''),
	noTools: projectFile.replace(/^tools: .*\n/m, '')
};

export const terminalPrompt = '@agent-fare-reviewer check src/fares.ts against the legacy tariff';
