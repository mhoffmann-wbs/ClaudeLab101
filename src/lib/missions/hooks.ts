// Chapter 8 missions: hooks.
// Docs behind the goals: hooks#matcher-patterns (`*` matches every tool, `Edit|Write` either),
// hooks#configuration (handlers' `if`, permission rule syntax, tool events only), hooks#exit-code-2
// (PreToolUse exit 2 blocks the call), hooks#pretooluse-decision-control.
import { LEGACY_HOOK, referenceSetup } from '#lib/lab/setup.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import type { Mission } from './types.ts';

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

/** The freeze hook: it blocks every call it runs for (exit 2). */
export const FREEZE_HOOK = 'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/freeze.ts';

/** The reference project file with a second PreToolUse group around `hooks` (JSON-escaped). */
function project(freezeGroups: string): string {
	const legacy = LEGACY_HOOK.replaceAll('"', '\\"');
	return String.raw`{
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
            "command": "${legacy}"
          }
        ]
      },
${freezeGroups}
    ]
  }
}`;
}

const freeze = FREEZE_HOOK.replaceAll('"', '\\"');

const freezeHook: Mission = {
	id: 'hooks-timetable-freeze',
	chapter: 'hooks',
	title: { en: 'The timetable freeze', de: 'Der Fahrplan-Freeze' },
	story: {
		en: `The new winter timetable goes live on Sunday. Until then the repo is frozen: no changes and no pushes. The team added a PreToolUse hook, \`.claude/hooks/freeze.ts\`, that blocks every call it runs for (exit code 2, with a note about the freeze).

But the hook runs for every tool, so Claude can't even read a file or run the tests to answer a question. Change the hook's configuration in \`.claude/settings.json\` so it runs only for file edits, new files and \`git push\`. Leave the script and the legacy hook as they are.`,
		de: `Am Sonntag startet der neue Winterfahrplan. Bis dahin ist das Repo eingefroren: keine Änderungen und keine Pushes. Das Team hat einen PreToolUse-Hook eingebaut, \`.claude/hooks/freeze.ts\`, der jeden Aufruf blockiert, für den er läuft (Exit-Code 2, mit einem Hinweis auf den Freeze).

Aber der Hook läuft für jedes Tool, also kann Claude nicht einmal eine Datei lesen oder die Tests ausführen, um eine Frage zu beantworten. Ändere die Konfiguration des Hooks in \`.claude/settings.json\`, sodass er nur für Datei-Änderungen, neue Dateien und \`git push\` läuft. Lass das Skript und den Legacy-Hook, wie sie sind.`
	},
	start: () => {
		const s = referenceSetup();
		s.settings.project = project(String.raw`      {
        "matcher": "*",
        "hooks": [
          { "type": "command", "command": "${freeze}" }
        ]
      }`);
		s.hookResults[FREEZE_HOOK] = {
			exit: 2,
			stderr: 'Timetable freeze until Sunday 06:00: no changes, no pushes.'
		};
		return s;
	},
	open: 'settings:project',
	goals: [
		{
			id: 'edit',
			label: {
				en: 'Editing `src/fares.ts` is blocked by the freeze hook',
				de: '`src/fares.ts` zu bearbeiten blockiert der Freeze-Hook'
			},
			check: {
				kind: 'call',
				call: { tool: 'Edit', path: 'src/fares.ts' },
				decision: 'deny',
				reasons: ['hookDeny']
			}
		},
		{
			id: 'write',
			label: {
				en: 'Writing a new `migrations/003_cabin_notes.sql` is blocked by the freeze hook',
				de: 'Eine neue `migrations/003_cabin_notes.sql` zu schreiben blockiert der Freeze-Hook'
			},
			check: {
				kind: 'call',
				call: { tool: 'Write', path: 'migrations/003_cabin_notes.sql' },
				decision: 'deny',
				reasons: ['hookDeny']
			}
		},
		{
			id: 'push',
			label: {
				en: '`git push origin main` is blocked by the freeze hook',
				de: '`git push origin main` blockiert der Freeze-Hook'
			},
			check: {
				kind: 'call',
				call: bash('git push origin main'),
				decision: 'deny',
				reasons: ['hookDeny']
			}
		},
		{
			id: 'read',
			label: { en: 'Reading `src/fares.ts` runs', de: '`src/fares.ts` zu lesen läuft' },
			check: { kind: 'call', call: { tool: 'Read', path: 'src/fares.ts' }, decision: 'allow' }
		},
		{
			id: 'test',
			label: { en: '`npm test` runs', de: '`npm test` läuft' },
			check: { kind: 'call', call: bash('npm test'), decision: 'allow' }
		},
		{
			id: 'log',
			label: { en: '`git log --oneline -5` runs', de: '`git log --oneline -5` läuft' },
			check: { kind: 'call', call: bash('git log --oneline -5'), decision: 'allow' }
		}
	],
	hints: [
		{
			en: 'A matcher group’s `matcher` picks the tools its hooks run for. `*` is every tool.',
			de: 'Der `matcher` einer Matcher-Gruppe wählt die Tools, für die ihre Hooks laufen. `*` ist jedes Tool.'
		},
		{
			en: '`Edit|Write` matches either tool. A `Bash` matcher alone would block `npm test` as well: one Bash hook sees every command.',
			de: '`Edit|Write` passt auf beide Tools. Ein `Bash`-Matcher allein würde auch `npm test` blockieren: Ein Bash-Hook sieht jeden Befehl.'
		},
		{
			en: 'A hook handler can carry an `if` in permission rule syntax: with `"if": "Bash(git push *)"` it runs only for pushes. The legacy hook above uses `if` the same way. Use two matcher groups, each with the same command.',
			de: 'Ein Hook-Handler kann ein `if` in der Syntax der Berechtigungsregeln tragen: Mit `"if": "Bash(git push *)"` läuft er nur für Pushes. Der Legacy-Hook darüber nutzt `if` genauso. Nimm zwei Matcher-Gruppen, jede mit demselben Befehl.'
		}
	],
	solution: {
		'settings:project': project(String.raw`      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "${freeze}" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "if": "Bash(git push *)",
            "command": "${freeze}"
          }
        ]
      }`)
	},
	success: {
		en: 'The freeze now runs only where it has something to block. With `"matcher": "Bash"` and no `if`, the hook would start for every command, and Claude Code would refuse `npm test` before any allow rule is read: a PreToolUse hook that blocks comes first.',
		de: 'Der Freeze läuft jetzt nur dort, wo er etwas zu blockieren hat. Mit `"matcher": "Bash"` und ohne `if` würde der Hook für jeden Befehl starten, und Claude Code lehnte `npm test` ab, bevor eine Allow-Regel gelesen wird: Ein PreToolUse-Hook, der blockiert, kommt zuerst.'
	}
};

export default [freezeHook];
