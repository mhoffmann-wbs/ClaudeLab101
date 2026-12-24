// Chapter 1 missions: prompting for code (pointing at files with `@`).
// Docs behind the goals: common-workflows#reference-files-and-directories (`@file` brings the
// contents, `@dir` a listing; a file a Read deny rule matches isn't included;
// CLAUDE_CODE_DISABLE_FILE_MENTIONS=1 leaves only paths), settings-reference#variables-claude-code-ignores-in-env
// (project and local settings can't set that variable; user, `--settings` and managed can).
import { referenceSetup } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

/** Your user file: the reference one, plus the variable from an old experiment. */
const user = String.raw`{
  "spinnerTipsEnabled": false,
  "env": {
    "CLAUDE_CODE_DISABLE_FILE_MENTIONS": "1"
  },
  "permissions": {
    "allow": ["Bash(git log *)"]
  }
}`;

const mentionsBack: Mission = {
	id: 'prompting-mentions-back',
	chapter: 'prompting',
	title: { en: 'Bring back @', de: '@ zurückholen' },
	story: {
		en: `Since you copied a colleague's settings, \`@src/fares.ts\` in your prompts gives Claude only the path, and Claude spends a request reading the file. A teammate tried to fix it for everyone with \`"CLAUDE_CODE_DISABLE_FILE_MENTIONS": "0"\` in the project's \`env\`. Nothing changed.

Make \`@\` bring files and folders into your messages again. \`.env\` must stay out: the project denies reading it, and that should still hold for \`@.env\`.`,
		de: `Seit du die Einstellungen einer Kollegin übernommen hast, gibt \`@src/fares.ts\` in deinen Prompts Claude nur den Pfad, und Claude braucht eine Anfrage, um die Datei zu lesen. Jemand aus dem Team hat versucht, es für alle mit \`"CLAUDE_CODE_DISABLE_FILE_MENTIONS": "0"\` im \`env\` des Projekts zu beheben. Nichts hat sich geändert.

Sorg dafür, dass \`@\` wieder Dateien und Ordner in deine Nachrichten bringt. \`.env\` muss draußen bleiben: Das Projekt verbietet, sie zu lesen, und das soll auch für \`@.env\` gelten.`
	},
	start: () => {
		const s = referenceSetup();
		s.settings.user = user;
		s.settings.project = s.settings.project!.replace(
			'{\n  "permissions"',
			'{\n  "env": {\n    "CLAUDE_CODE_DISABLE_FILE_MENTIONS": "0"\n  },\n  "permissions"'
		);
		return s;
	},
	open: 'settings:project',
	goals: [
		{
			id: 'file',
			label: {
				en: '`@src/fares.ts` brings the file’s contents',
				de: '`@src/fares.ts` bringt den Inhalt der Datei mit'
			},
			check: { kind: 'mention', target: 'src/fares.ts', is: 'file' }
		},
		{
			id: 'dir',
			label: {
				en: '`@migrations` brings the folder’s listing',
				de: '`@migrations` bringt die Liste des Ordners mit'
			},
			check: { kind: 'mention', target: 'migrations', is: 'directory' }
		},
		{
			id: 'env',
			label: {
				en: '`@.env` gives only the path, because the project denies reading it',
				de: '`@.env` gibt nur den Pfad, weil das Projekt das Lesen verbietet'
			},
			check: { kind: 'mention', target: '.env', is: 'pathOnly', reason: 'denied' }
		}
	],
	hints: [
		{
			en: 'The editor opens on the project file, but the project’s `env` can’t set this variable: project and local settings are ignored for it.',
			de: 'Der Editor öffnet die Projektdatei, aber das `env` des Projekts kann diese Variable nicht setzen: Projekt- und lokale Einstellungen werden für sie ignoriert.'
		},
		{
			en: 'Your user file, `~/.claude/settings.json`, sets it to `"1"`, and a settings file’s value counts. Remove it there (or set `"0"`).',
			de: 'Deine Benutzerdatei `~/.claude/settings.json` setzt sie auf `"1"`, und der Wert einer Einstellungsdatei zählt. Entfern sie dort (oder setz `"0"`).'
		}
	],
	solution: {
		'settings:user': String.raw`{
  "spinnerTipsEnabled": false,
  "permissions": {
    "allow": ["Bash(git log *)"]
  }
}`
	},
	success: {
		en: '`@src/fares.ts` now comes with your message, with no Read call and no extra request. The teammate’s `"0"` in the project file never counted and can go. `@.env` stays a bare path: a file a Read deny rule matches isn’t included, whatever the variable says.',
		de: '`@src/fares.ts` kommt jetzt mit deiner Nachricht, ohne Read-Aufruf und ohne zusätzliche Anfrage. Die `"0"` im Projekt hat nie gezählt und kann weg. `@.env` bleibt ein bloßer Pfad: Eine Datei, auf die eine Read-Deny-Regel passt, wird nicht eingebunden, egal was die Variable sagt.'
	}
};

export default [mentionsBack];
