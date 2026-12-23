// skills/commands: the `/` menu and Enter through sim/commands, and the commands the app has used so far.
// commands.test.ts pins what the text claims. Docs: commands (intro, #all-commands,
// #commands-across-a-typical-workflow, #how-the-command-menu-matches-what-you-type), skills#bundled-skills.

import type { Localized } from '#lib/i18n/langs.ts';

/** One line per command in the catalog, worded after the docs' Purpose column. */
export const purpose: Record<string, Localized> = {
	init: {
		en: 'Write a starter CLAUDE.md for the project',
		de: 'Eine erste CLAUDE.md für das Projekt schreiben'
	},
	memory: {
		en: 'Edit CLAUDE.md files and auto memory',
		de: 'CLAUDE.md-Dateien und Auto Memory bearbeiten'
	},
	permissions: {
		en: 'View and change allow, ask and deny rules',
		de: 'Allow-, Ask- und Deny-Regeln ansehen und ändern'
	},
	plan: {
		en: 'Have Claude write a plan before the work',
		de: 'Claude vor der Arbeit einen Plan schreiben lassen'
	},
	model: { en: 'Switch the model', de: 'Das Modell wechseln' },
	context: {
		en: 'Show what fills the context window',
		de: 'Zeigen, was das Kontextfenster füllt'
	},
	compact: {
		en: 'Summarize the conversation to free space',
		de: 'Die Unterhaltung zusammenfassen, um Platz zu schaffen'
	},
	btw: {
		en: 'A side question that stays out of the conversation',
		de: 'Eine Nebenfrage, die nicht in die Unterhaltung eingeht'
	},
	tasks: {
		en: 'List the session’s background work',
		de: 'Die Hintergrundarbeit der Sitzung auflisten'
	},
	diff: {
		en: 'Review the changes in your working tree',
		de: 'Die Änderungen in deinem Arbeitsbaum prüfen'
	},
	'code-review': {
		en: 'Review the current diff for bugs',
		de: 'Den aktuellen Diff auf Fehler prüfen'
	},
	'security-review': {
		en: 'Check your branch’s changes for vulnerabilities',
		de: 'Die Änderungen deines Branches auf Sicherheitslücken prüfen'
	},
	clear: {
		en: 'Start a new conversation with empty context',
		de: 'Eine neue Unterhaltung mit leerem Kontext beginnen'
	},
	resume: {
		en: 'Go back to an earlier conversation',
		de: 'Zu einer früheren Unterhaltung zurückkehren'
	},
	rewind: {
		en: 'Roll code and conversation back to a checkpoint',
		de: 'Code und Unterhaltung auf einen Checkpoint zurücksetzen'
	},
	doctor: {
		en: 'Check your setup and propose fixes',
		de: 'Dein Setup prüfen und Korrekturen vorschlagen'
	},
	autocompact: {
		en: 'Set how full the window gets before compacting',
		de: 'Festlegen, wie voll das Fenster vor dem Komprimieren wird'
	},
	status: {
		en: 'Version, model, account and connectivity',
		de: 'Version, Modell, Konto und Verbindung'
	},
	hooks: { en: 'View your hook configurations', de: 'Deine Hook-Konfigurationen ansehen' },
	exit: { en: 'Leave Claude Code', de: 'Claude Code beenden' },
	'add-dir': { en: 'Add a working directory', de: 'Ein Arbeitsverzeichnis hinzufügen' },
	help: { en: 'Show help and the commands', de: 'Hilfe und die Befehle anzeigen' },
	usage: {
		en: 'Session cost, plan limits and stats',
		de: 'Kosten der Sitzung, Plan-Limits und Statistik'
	},
	heapdump: {
		en: 'Write a heap snapshot for memory problems',
		de: 'Einen Heap-Snapshot für Speicherprobleme schreiben'
	}
};

/** Lines to try in the lesson's prompt box. */
export const samples = [
	'/new',
	'/adddir',
	'/review 12',
	'/clera',
	'/heapd',
	'/heapdump',
	'please /compact'
];

/** The TryThis lines. */
export const tries = {
	undo: '/undo',
	queued: '/context',
	immediate: '/status',
	inside: 'please /compact'
};

export const terminal = { line: '/clera' };
