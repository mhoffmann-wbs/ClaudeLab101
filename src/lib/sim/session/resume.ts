// Resuming sessions from the terminal: which session `--continue` reopens, what `/clear` does with the
// one you leave, which permission mode a resumed session starts in, and which launch flags you pass
// again.
//
// Docs: sessions#resume-a-session (the entry points), #manage-context-within-a-session (`/clear`
// saves the previous session for `/resume`), #flags-to-pass-again-when-you-resume,
// #permission-mode-on-resume (the "Terminal" rows: `--continue`, `--resume <id>`, `--resume <name>`
// matching one session); permission-modes#which-mode-a-session-starts-in.
//
// Left out: the session picker and `/resume` inside a session (they follow other mode rules), `-p`,
// VS Code, background sessions, `--fork-session` beyond plan mode, worktrees, names that match several
// sessions, the "Resume this conversation?" dialog. An `auto` session whose account no longer meets
// the auto mode requirements is assumed to start like a new session.

import type { Mode } from '#lib/sim/permissions/types.ts';

export type SessionMode = Mode | 'auto';

export interface SavedSession {
	id: string;
	/** The directory the session ran in. */
	cwd: string;
	/** When it was last active (any increasing number). */
	lastActive: number;
	/** The permission mode it ended in. */
	endedIn: SessionMode;
	prompts: string[];
}

/** `claude --continue`: the most recent session in the current directory. */
export function continueTarget(sessions: SavedSession[], cwd: string): SavedSession | undefined {
	return sessions
		.filter((s) => s.cwd === cwd)
		.reduce<SavedSession | undefined>(
			(a, s) => (!a || s.lastActive > a.lastActive ? s : a),
			undefined
		);
}

/**
 * `/clear`: the current session is saved as it is (`/resume` can reopen it) and a new, empty one
 * starts in the same directory and mode.
 */
export function clear(
	sessions: SavedSession[],
	current: SavedSession,
	newId: string,
	now: number
): { saved: SavedSession[]; current: SavedSession } {
	return {
		saved: [...sessions.filter((s) => s.id !== current.id), current],
		current: { id: newId, cwd: current.cwd, lastActive: now, endedIn: current.endedIn, prompts: [] }
	};
}

export interface Launch {
	/** `--permission-mode` on the resuming command line (`bypassPermissions` for the skip flag). */
	permissionMode?: SessionMode;
	/** A `permissions.defaultMode` from a settings file that takes effect. */
	settingsDefaultMode?: SessionMode;
	/** Auto mode is available to this account. */
	autoAvailable: boolean;
	forkSession?: boolean;
}

/** The mode a new session would start in from the same command line (M#which-mode-a-session-starts-in). */
export function newSessionMode(launch: Launch): SessionMode {
	return (
		launch.permissionMode ??
		launch.settingsDefaultMode ??
		(launch.autoAvailable ? 'auto' : 'default')
	);
}

/** The permission mode after `claude --continue` or `claude --resume <id>` (the "Terminal" rows). */
export function modeOnResume(endedIn: SessionMode, launch: Launch): SessionMode {
	if (launch.permissionMode) return launch.permissionMode;
	switch (endedIn) {
		case 'bypassPermissions':
			return newSessionMode(launch);
		case 'plan':
			return launch.forkSession ? newSessionMode(launch) : 'plan';
		case 'auto':
			return launch.autoAvailable ? 'auto' : newSessionMode(launch);
		case 'default':
			// Manual stays Manual unless a settings file's defaultMode takes effect.
			return launch.settingsDefaultMode ?? 'default';
		default:
			return endedIn;
	}
}

/** Launch flags Claude Code doesn't restore on `--continue`/`--resume` (S#flags-to-pass-again…). */
export const NOT_RESTORED = [
	'--mcp-config',
	'--plugin-dir',
	'--add-dir',
	'--settings',
	'--fallback-model',
	'--tools',
	'--allowedTools',
	'--disallowedTools'
];

/** The flags (with their values) from the original command line that a resume needs again. */
export function flagsToRepeat(argv: string[]): string[] {
	const out: string[] = [];
	for (let i = 0; i < argv.length; i++) {
		const [flag, glued] = argv[i].split(/=(.*)/s);
		if (!NOT_RESTORED.includes(flag)) continue;
		if (glued !== undefined) out.push(argv[i]);
		else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('-')) out.push(flag, argv[++i]);
		else out.push(flag);
	}
	return out;
}
