// Chapter 5 missions: workflows (plan mode).
// Docs behind the goals: permission-modes#switch-permission-modes (`permissions.defaultMode`, the
// settings levels: local beats user), permission-modes#plan-mode (edits wait for you; read-only work
// and allowed commands go ahead), settings#settings-precedence.
import { referenceSetup } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

/** Your user file: the reference one, starting every session in acceptEdits. */
const user = String.raw`{
  "spinnerTipsEnabled": false,
  "permissions": {
    "defaultMode": "acceptEdits",
    "allow": ["Bash(git log *)"]
  }
}`;

const planFirst: Mission = {
	id: 'workflows-plan-first',
	chapter: 'workflows',
	title: { en: 'Plan first, in sleeper only', de: 'Erst planen, nur in sleeper' },
	story: {
		en: `You start every session in \`acceptEdits\`: your user file says so, and in most projects you like it. In sleeper it has bitten you twice, with fare changes you'd have stopped if you'd seen a plan first.

Make sessions in sleeper start in plan mode, for you only: your teammates keep their own habits, and your other projects keep \`acceptEdits\`. While Claude plans, it may still run the tests.`,
		de: `Du startest jede Sitzung in \`acceptEdits\`: Deine Benutzerdatei sagt das so, und in den meisten Projekten magst du es. In sleeper hat es dich zweimal erwischt, mit Tarifänderungen, die du gestoppt hättest, wenn du vorher einen Plan gesehen hättest.

Sorg dafür, dass Sitzungen in sleeper im Plan-Modus starten, nur für dich: Dein Team behält seine eigenen Gewohnheiten, und deine anderen Projekte behalten \`acceptEdits\`. Während Claude plant, darf es weiter die Tests ausführen.`
	},
	start: () => {
		const s = referenceSetup();
		s.settings.user = user;
		return s;
	},
	open: 'settings:local',
	goals: [
		{
			id: 'mode',
			label: {
				en: 'A session in sleeper starts in plan mode, set in `.claude/settings.local.json`',
				de: 'Eine Sitzung in sleeper startet im Plan-Modus, gesetzt in `.claude/settings.local.json`'
			},
			check: { kind: 'mode', mode: 'plan', source: 'local' }
		},
		{
			id: 'edit',
			label: {
				en: 'Editing `src/fares.ts` waits for you (plan mode)',
				de: '`src/fares.ts` zu bearbeiten wartet auf dich (Plan-Modus)'
			},
			check: {
				kind: 'call',
				call: { tool: 'Edit', path: 'src/fares.ts' },
				decision: 'ask',
				reasons: ['planEdit']
			}
		},
		{
			id: 'test',
			label: { en: '`npm test` runs', de: '`npm test` läuft' },
			check: { kind: 'call', call: { tool: 'Bash', command: 'npm test' }, decision: 'allow' }
		},
		{
			id: 'user',
			label: {
				en: 'Your user file still starts other projects in `acceptEdits`',
				de: 'Deine Benutzerdatei startet andere Projekte weiter in `acceptEdits`'
			},
			check: {
				kind: 'setting',
				source: 'user',
				path: 'permissions.defaultMode',
				value: 'acceptEdits'
			}
		},
		{
			id: 'team',
			label: {
				en: 'The shared `.claude/settings.json` sets no mode',
				de: 'Die geteilte `.claude/settings.json` setzt keinen Modus'
			},
			check: { kind: 'setting', source: 'project', path: 'permissions.defaultMode' }
		}
	],
	hints: [
		{
			en: '`permissions.defaultMode` picks the mode a session starts in. Several files can set it; the one with the highest precedence wins.',
			de: '`permissions.defaultMode` wählt den Modus, in dem eine Sitzung startet. Mehrere Dateien können ihn setzen; die mit dem höchsten Rang gewinnt.'
		},
		{
			en: 'The local file, `.claude/settings.local.json`, is yours and only for this repo (git ignores it), and it outranks both the project file and your user file.',
			de: 'Die lokale Datei `.claude/settings.local.json` gehört dir und gilt nur für dieses Repo (git ignoriert sie), und sie hat Vorrang vor der Projektdatei und deiner Benutzerdatei.'
		},
		{
			en: '`{ "permissions": { "defaultMode": "plan" } }` in `.claude/settings.local.json`',
			de: '`{ "permissions": { "defaultMode": "plan" } }` in `.claude/settings.local.json`'
		}
	],
	solution: {
		'settings:local': String.raw`{
  "permissions": {
    "defaultMode": "plan"
  }
}`
	},
	success: {
		en: 'Sessions in sleeper now open in plan mode for you alone. Claude reads and runs the allowed tests, and every edit waits until you approve it or the plan. When you want to skip planning for one session, `claude --permission-mode acceptEdits` beats every settings file, and Shift+Tab switches modes during a session.',
		de: 'Sitzungen in sleeper öffnen jetzt nur bei dir im Plan-Modus. Claude liest und führt die erlaubten Tests aus, und jede Bearbeitung wartet, bis du sie oder den Plan freigibst. Willst du für eine Sitzung aufs Planen verzichten, schlägt `claude --permission-mode acceptEdits` jede Einstellungsdatei, und Shift+Tab wechselt den Modus während einer Sitzung.'
	}
};

export default [planFirst];
