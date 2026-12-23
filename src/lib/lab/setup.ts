// A Config Lab setup: everything the simulators need to decide a Night Train tool call, as you edit
// it in the lab. Pure data; lib/lab/run.ts turns a setup and a call into a record.
//
// The settings levels are kept as text, as written, so a broken file reaches the resolver and shows
// up as ignored (settings#fix-a-broken-settings-file) instead of breaking the page. Hooks live inside
// the settings files (hooks#hook-locations). Hooks don't run in the lab: `hookResults` says what each
// hook command returns (exit code, stdout, stderr), as sim/hooks expects.
//
// Left out: managed drop-in folders, `--setting-sources`, `--add-dir`, plugins and skills.

import type { HookResult } from '#lib/sim/hooks/run.ts';
import type { Mode, Source } from '#lib/sim/permissions/types.ts';
import { starterVfs } from '#lib/starter/files.ts';

export interface Setup {
	/** The settings files by level, as text. A level that isn't here (or is empty) has no file. */
	settings: Partial<Record<Source, string>>;
	/** What a hook command returns, keyed by the command as written. Not listed: exit 0, no output. */
	hookResults: Record<string, HookResult>;
	/** The directory Claude Code starts in, and your home directory. Absolute. */
	cwd: string;
	home: string;
	/** `--permission-mode`. Undefined: the mode comes from `permissions.defaultMode`, else default. */
	mode?: Mode;
	/** Have you trusted the folder (the trust dialog)? */
	trusted: boolean;
	/** The instruction files (CLAUDE.md, CLAUDE.local.md, .claude/rules/), absolute path → text. */
	memory: Record<string, string>;
}

export const HOME = '/home/you';
export const ROOT = `${HOME}/sleeper`;

/** The PreToolUse hook of the reference setup, as written in the project file. */
export const LEGACY_HOOK = '"$CLAUDE_PROJECT_DIR"/.claude/hooks/protect-legacy.sh';

/** The `sleeper` project's `.claude/settings.json` in the lab. */
const project = String.raw`{
  "permissions": {
    "allow": [
      "Bash(npm test)",
      "Bash(npm run seatmap *)",
      "Edit(src/**)",
      "WebFetch(domain:nodejs.org)"
    ],
    "ask": ["Bash(npm run db:migrate)"],
    "deny": ["Read(./.env)", "Read(./tools/agency-export/.env)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit",
        "hooks": [
          {
            "type": "command",
            "if": "Edit(src/legacy/**)",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-legacy.sh"
          }
        ]
      }
    ]
  }
}`;

/** Your `~/.claude/settings.json`: small, as most are. */
const user = String.raw`{
  "spinnerTipsEnabled": false,
  "permissions": {
    "allow": ["Bash(git log *)"]
  }
}`;

/** Your own instructions for every project. */
const userMemory = `# Me

- Answer in short paragraphs.
- Never push without asking me first.
`;

/** Is this repo file an instruction file Claude Code loads (sim/memory)? */
const isMemoryFile = (path: string) =>
	/(^|\/)(CLAUDE\.md|CLAUDE\.local\.md|AGENTS\.md)$/.test(path) || path.includes('/.claude/rules/');

/** The instruction files of the starter repo, plus your user CLAUDE.md. */
export function referenceMemory(root = ROOT, home = HOME): Record<string, string> {
	const repo = [...starterVfs(root)].filter(([path]) => isMemoryFile(path));
	return { [`${home}/.claude/CLAUDE.md`]: userMemory, ...Object.fromEntries(repo) };
}

/**
 * The reference setup: the `sleeper` project settings (with one PreToolUse hook that blocks edits
 * under `src/legacy/`), a small user file, the folder trusted, no mode flag.
 */
export function referenceSetup(): Setup {
	return {
		settings: { project, user },
		hookResults: {
			[LEGACY_HOOK]: {
				exit: 2,
				stderr:
					"src/legacy/ is the old booking system's tariff: other systems load it. Don't edit it."
			}
		},
		cwd: ROOT,
		home: HOME,
		trusted: true,
		memory: referenceMemory()
	};
}
