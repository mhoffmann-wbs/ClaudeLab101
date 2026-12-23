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
import type { Localized } from '#lib/i18n/langs.ts';
import type { Decision, Source } from '#lib/sim/permissions/types.ts';
import { referenceSetup, type Setup } from './setup.ts';

export interface Preset {
	id: string;
	title: Localized;
	/** What to look at: names the scenario and the outcome `expect` pins. */
	notice: Localized;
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

export const NO_PUSH_HOOK = 'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/no-push.ts';

export const presets: Preset[] = [
	{
		// A local allow can't open what a project deny closes.
		id: 'localAllowUnderDeny',
		title: { en: 'Local allow under a project deny', de: 'Lokales Allow unter Projekt-Deny' },
		notice: {
			en: 'Your local file allows reading .env, but the project denies it. Pick Read(.env): a deny at any level wins, so it stays refused.',
			de: 'Deine lokale Datei erlaubt das Lesen von .env, das Projekt verbietet es. Wähl Read(.env): ein Deny auf irgendeiner Ebene gewinnt, also bleibt es abgelehnt.'
		},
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
		title: { en: 'defaultMode: acceptEdits', de: 'defaultMode: acceptEdits' },
		notice: {
			en: 'Your local file starts the session in acceptEdits. Pick Edit(README.md): no rule allows it, and the mode approves it instead of asking.',
			de: 'Deine lokale Datei startet die Sitzung in acceptEdits. Wähl Edit(README.md): keine Regel erlaubt es, und der Modus gibt es frei, statt zu fragen.'
		},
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
		title: { en: 'A hook blocks git push', de: 'Ein Hook blockiert git push' },
		notice: {
			en: 'The project file gains a PreToolUse hook on Bash with if: Bash(git push *) that exits 2. Pick git push: the hook refuses it. npm test skips the hook.',
			de: 'Die Projektdatei bekommt einen PreToolUse-Hook auf Bash mit if: Bash(git push *), der mit 2 endet. Wähl git push: der Hook lehnt ab. npm test überspringt den Hook.'
		},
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
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/no-push.ts"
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
		title: { en: 'Folder not trusted', de: 'Ordner nicht vertraut' },
		notice: {
			en: "You haven't accepted the trust dialog. Pick npm test: the project's allow rules wait for trust, so it asks. Its deny and ask rules still apply.",
			de: 'Du hast den Vertrauensdialog nicht bestätigt. Wähl npm test: die Allow-Regeln des Projekts warten auf dein Vertrauen, also fragt es. Seine Deny- und Ask-Regeln gelten weiter.'
		},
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
		title: { en: '--settings deny over local allow', de: '--settings-Deny über lokalem Allow' },
		notice: {
			en: 'A --settings file denies npm test, your local file allows it. Pick npm test: refused, and the panel names the rule in --settings.',
			de: 'Eine --settings-Datei verbietet npm test, deine lokale Datei erlaubt es. Wähl npm test: abgelehnt, und das Panel nennt die Regel in --settings.'
		},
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
		title: { en: 'A /-rule in your user file', de: 'Eine /-Regel in deiner Benutzerdatei' },
		notice: {
			en: "Your user file denies Read(/tools/agency-export/**). In user settings a leading / means ~/.claude, so reading the agency tool's README still runs.",
			de: 'Deine Benutzerdatei verbietet Read(/tools/agency-export/**). In den Benutzereinstellungen heißt ein führendes / ~/.claude, also läuft das Lesen der README des Agentur-Tools weiter.'
		},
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
		title: { en: 'disableAllHooks', de: 'disableAllHooks' },
		notice: {
			en: 'Your local file turns all hooks off. Pick Edit(src/legacy/tariff.cjs): the legacy hook is skipped, and Edit(src/**) approves the edit.',
			de: 'Deine lokale Datei schaltet alle Hooks ab. Wähl Edit(src/legacy/tariff.cjs): der Legacy-Hook wird übersprungen, und Edit(src/**) gibt die Änderung frei.'
		},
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

/** The reference setup as the first entry of the picker. */
export const reference = {
	id: 'reference',
	title: { en: 'Reference setup', de: 'Referenz-Setup' },
	notice: {
		en: 'The sleeper project settings with one PreToolUse hook that blocks edits under src/legacy/, a small user file, the folder trusted, no mode flag. Pick a call and read why it gets its decision.',
		de: 'Die Projekteinstellungen von sleeper mit einem PreToolUse-Hook, der Änderungen unter src/legacy/ blockiert, eine kleine Benutzerdatei, der Ordner vertraut, kein Modus-Flag. Wähl einen Aufruf und lies, warum er seine Entscheidung bekommt.'
	}
} as const;
