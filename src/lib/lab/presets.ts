// Config Lab presets: the reference setup with one thing changed, and the scenario that shows what the
// change does. `expect` is the outcome the lab shows for that scenario; lab.test.ts pins every one
// through runScenario, and that the same scenario turns out differently in the reference setup
// (or, for an `unchanged` preset, the same).
//
// Docs behind each outcome: permissions#settings-precedence (a deny at any level wins),
// settings-reference#permissions-defaultmode, hooks#pretooluse-decision-control,
// permissions#project-allow-rules-and-workspace-trust, permissions#how-path-patterns-match (a `/`
// pattern in user settings anchors at ~/.claude), hooks#disable-or-remove-hooks.

import type { HookedReason } from '#lib/sim/hooks/run.ts';
import type { Decision, Source } from '#lib/sim/permissions/types.ts';
import { referenceSetup, type Setup } from './setup.ts';

export interface Preset {
	id: string;
	/** The scenario (lib/lab/scenarios.ts) that shows the change. */
	scenario: string;
	expect: { decision: Decision; reason: HookedReason };
	/** The change looks like it should matter but doesn't: the outcome is the reference one. */
	unchanged?: true;
	/** The settings levels the preset writes, for the editor to open first. Empty: not a file change. */
	changes: Source[];
	setup(): Setup;
}

/** Replace text that must be there: a preset that silently stops applying would pin nothing. */
function replace(text: string, from: string, to: string): string {
	if (!text.includes(from)) throw new Error(`preset: "${from}" not found`);
	return text.replace(from, to);
}

const withSetup = (change: (s: Setup) => void) => () => {
	const s = referenceSetup();
	change(s);
	return s;
};

export const NO_PUSH_HOOK = '"$CLAUDE_PROJECT_DIR"/.claude/hooks/no-push.sh';

export const presets: Preset[] = [
	{
		// A local allow can't open what a project deny closes.
		id: 'localAllowUnderDeny',
		scenario: 'readEnv',
		expect: { decision: 'deny', reason: 'denyRule' },
		unchanged: true,
		changes: ['local'],
		setup: withSetup((s) => {
			s.settings.local = String.raw`{
  "permissions": {
    "allow": ["Read(./.env)"]
  }
}`;
		})
	},
	{
		id: 'acceptEdits',
		scenario: 'editReadme',
		expect: { decision: 'allow', reason: 'acceptEdits' },
		changes: ['local'],
		setup: withSetup((s) => {
			s.settings.local = String.raw`{
  "permissions": {
    "defaultMode": "acceptEdits"
  }
}`;
		})
	},
	{
		id: 'hookBlocksPush',
		scenario: 'push',
		expect: { decision: 'deny', reason: 'hookDeny' },
		changes: ['project'],
		setup: withSetup((s) => {
			s.settings.project = replace(
				s.settings.project!,
				`    "PreToolUse": [
`,
				String.raw`    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "if": "Bash(git push *)",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/no-push.sh"
          }
        ]
      },
`
			);
			s.hookResults[NO_PUSH_HOOK] = {
				exit: 2,
				stderr: 'Pushing is for the release train: open a pull request instead.'
			};
		})
	},
	{
		id: 'untrusted',
		scenario: 'test',
		expect: { decision: 'ask', reason: 'prompt' },
		changes: [],
		setup: withSetup((s) => {
			s.trusted = false;
		})
	},
	{
		// A deny in the --settings file wins over your local allow (and would at any level).
		id: 'cliDenyOverLocalAllow',
		scenario: 'test',
		expect: { decision: 'deny', reason: 'denyRule' },
		changes: ['cli', 'local'],
		setup: withSetup((s) => {
			s.settings.cli = String.raw`{
  "permissions": {
    "deny": ["Bash(npm test)"]
  }
}`;
			s.settings.local = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"]
  }
}`;
		})
	},
	{
		// A deny for the agency export tool in your user file, with a leading `/`: there it anchors at
		// ~/.claude, not at the repo, so the read still goes through.
		id: 'userSlashAnchor',
		scenario: 'readAgencyReadme',
		expect: { decision: 'allow', reason: 'readOnly' },
		unchanged: true,
		changes: ['user'],
		setup: withSetup((s) => {
			s.settings.user = replace(
				s.settings.user!,
				`"allow": ["Bash(git log *)"]`,
				`"allow": ["Bash(git log *)"],
    "deny": ["Read(/tools/agency-export/**)"]`
			);
		})
	},
	{
		id: 'disableAllHooks',
		scenario: 'editLegacy',
		expect: { decision: 'allow', reason: 'allowRule' },
		changes: ['local'],
		setup: withSetup((s) => {
			s.settings.local = String.raw`{
  "disableAllHooks": true
}`;
		})
	}
];

export const presetById = (id: string | null | undefined) => presets.find((p) => p.id === id);
