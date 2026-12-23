// The reference setup of the Config Lab and the Session Explorer: the `sleeper` project settings, a
// small user file, one PreToolUse hook and the starter repo's instruction files. The Setup type (what
// a setup holds, and what it leaves out) is in sim/session/setup.ts; lib/lab/run.ts turns a setup and a
// call into a record, sim/session/run.ts a setup and a script into a trace.

import type { Setup } from '#lib/sim/session/setup.ts';
import { starterVfs } from '#lib/starter/files.ts';

export type { Setup };

export const HOME = '/home/you';
export const ROOT = `${HOME}/sleeper`;

/** The PreToolUse hook of the reference setup, as written in the project file. */
export const LEGACY_HOOK = 'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/protect-legacy.ts';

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
    "deny": ["Read(./.env)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit",
        "hooks": [
          {
            "type": "command",
            "if": "Edit(src/legacy/**)",
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-legacy.ts"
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
