// A setup: everything the simulators need to decide what happens in a Night Train session, as you
// edit it in the Config Lab or the Session Explorer. Pure data.
//
// The settings levels are kept as text, as written, so a broken file reaches the resolver and shows
// up as ignored (settings#fix-a-broken-settings-file) instead of breaking the page. Hooks live inside
// the settings files (hooks#hook-locations). Hooks don't run: `hookResults` says what each hook
// command returns (exit code, stdout, stderr), as sim/hooks expects.
//
// Left out: managed drop-in folders, `--setting-sources`, `--add-dir`, plugins and skills.

import type { HookResult } from '../hooks/run.ts';
import type { Mode, Source } from '../permissions/types.ts';

export interface Setup {
	/** The settings files by level, as text. A level that isn't here (or is empty) has no file. */
	settings: Partial<Record<Source, string>>;
	/** What a hook command returns, keyed by the command as written. Not listed: exit 0, no output. */
	hookResults: Record<string, HookResult>;
	/**
	 * What a hook command returns on its first, second, … run in a session (the last one repeats),
	 * for hooks whose answer changes, such as a test run that fails and then passes. Takes precedence
	 * over `hookResults`.
	 */
	hookSequences?: Record<string, HookResult[]>;
	/** The directory Claude Code starts in, and your home directory. Absolute. */
	cwd: string;
	home: string;
	/** `--permission-mode`. Undefined: the mode comes from `permissions.defaultMode`, else default. */
	mode?: Mode;
	/** Have you trusted the folder (the trust dialog)? */
	trusted: boolean;
	/** The instruction files (CLAUDE.md, CLAUDE.local.md, .claude/rules/), absolute path → text. */
	memory: Record<string, string>;
	/**
	 * Other files you edit next to the settings and instructions, absolute path → text: a skill's
	 * SKILL.md, a subagent's definition (missions read them through sim/skills and sim/agents). A
	 * session doesn't read them.
	 */
	files?: Record<string, string>;
}

/** What a hook command returns on its run number `n` (0 = first) in a session. */
export function hookResult(setup: Setup, command: string, n = 0): HookResult {
	const seq = setup.hookSequences?.[command];
	if (seq?.length) return seq[Math.min(n, seq.length - 1)];
	return setup.hookResults[command] ?? { exit: 0 };
}
