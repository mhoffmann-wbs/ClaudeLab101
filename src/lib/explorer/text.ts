// The Session Explorer's wording in both languages. `de` is typed as `typeof en`, so the keys cannot
// drift. Permission reasons, hook skip reasons and settings levels come from the shared i18n
// (`perm.reason.*`, `lab.reason.*`, `lab.hookSkip.*`, `settings.level.*`).

import type { Part } from '#lib/sim/context/budget.ts';
import type { Answer } from '#lib/sim/permissions/prompt.ts';
import type { ToolStatus } from '#lib/sim/session/run.ts';

const en = {
	intro:
		'Step through a Night Train session: three prompts, every tool call Claude tries, what the hooks and the permission check say, your answers to the prompts, the instruction files that load and the context filling up. Pick a preset or change the setup, and the session plays again.',
	presets: 'Presets',
	notice: 'What to look at',
	setup: 'Setup',
	edited: 'edited',
	reset: 'Back to the preset',
	modeFlag: 'Started with --permission-mode',
	noFlag: 'not set',
	trusted: 'You trusted the sleeper folder',
	openInLab: 'Open this setup’s preset in the Config Lab',
	files: 'Files and what each hook returns',
	answers: 'Your answers',
	answersNote: 'What you answer when a call asks. Change one and the session plays again.',
	noPrompts: 'No call asks in this session.',
	player: {
		label: 'Session player',
		first: 'To the start',
		prev: 'Back one step',
		next: 'Next step',
		last: 'To the end',
		step: 'Step {i} of {n}',
		replay: 'Again'
	},
	transcript: 'Session',
	notMade: 'Not reached: the turn stopped earlier.',
	context: {
		title: 'Context window',
		used: '{used} of {window} tokens before compaction',
		trigger: 'compacts at about {trigger}',
		source: {
			env: 'from CLAUDE_CODE_AUTO_COMPACT_WINDOW',
			flag: 'from --autocompact',
			perModel: 'from /autocompact',
			setting: 'from autoCompactWindow',
			auto: 'auto: 400K on a 1M model',
			default200K: '200K (1M context turned off)',
			modelLimit: 'the model’s window'
		},
		parts: {
			system: 'System prompt and environment',
			memory: 'Instruction files',
			tools: 'Tools and skills',
			prompt: 'Your prompts',
			response: 'Claude’s text',
			toolCall: 'Tool calls',
			toolResult: 'Tool results',
			hook: 'Hook output',
			skill: 'Skills',
			summary: 'Summary'
		} satisfies Record<Part, string>
	},
	detail: {
		title: 'This step',
		decision: 'Decision',
		hooks: '{event} hooks',
		noHooks: 'None configured for this event.',
		runs: 'runs',
		exit: 'exit {exit}',
		skipped: 'skipped: {why}',
		hookSays: 'Claude sees: {text}',
		youSee: 'You see: {text}',
		prompt: 'The prompt',
		yourAnswer: 'your answer',
		notOffered: 'You set {answer}, but this prompt doesn’t offer it: Yes instead.',
		memory: 'Instruction files that load',
		saved: 'Saved to .claude/settings.local.json: {rules}',
		mode: 'Mode: {mode}'
	},
	status: {
		ran: 'runs',
		approved: 'you approved',
		denied: 'refused',
		refused: 'you refused',
		canceled: 'you pressed Esc'
	} satisfies Record<ToolStatus, string>,
	answer: {
		yes: 'Yes',
		yesSave: 'Yes, and don’t ask again',
		yesSession: 'Yes, for the rest of this session',
		yesAuto: 'Yes, and switch to auto mode',
		no: 'No',
		noComment: 'No, with a comment',
		esc: 'Esc'
	} satisfies Record<Answer, string>,
	cap: {
		startTitle: 'Claude Code starts',
		start:
			'The session starts in {mode} mode ({modeFrom}). Before you type, {files} load into the context.',
		modeFlag: 'from --permission-mode',
		modeFile: 'from {file}',
		modeDefault: 'no file sets a mode',
		startHook: ' A SessionStart hook adds its output.',
		promptTitle: 'Your prompt',
		switched: 'You press Shift+Tab from {from} to {mode} first. ',
		blocked: 'A UserPromptSubmit hook blocks the prompt: Claude never sees it. ',
		ran: 'It runs. ',
		approved: 'Claude Code asks, you answer {answer}, and it runs. ',
		denied: 'It doesn’t run. ',
		refused: 'Claude Code asks, you answer {answer}: it doesn’t run. ',
		canceled: 'It starts, and you press Esc: Claude Code cancels it. ',
		sessionApproved:
			'It runs without asking: you approved this file for the rest of the session earlier. ',
		ends: 'Claude stops the turn here.',
		goesOn: 'Claude gets the refusal as the call’s result and goes on.',
		failed: 'It fails, so PostToolUseFailure hooks run instead of PostToolUse. ',
		loads: 'It loads {files}. ',
		saves: '{rules} goes into .claude/settings.local.json. ',
		postContext: 'A {event} hook adds context for Claude. ',
		sayTitle: 'Claude',
		compactTitle: 'Auto-compaction',
		compact:
			'The context holds {before} tokens, past the trigger at about {trigger}. Before the next request Claude Code summarizes the conversation: the startup content reloads, {n} items are summarized away, and files loaded on demand load again when Claude next touches them.',
		compactHook: ' A SessionStart hook with the compact matcher adds its output again.',
		stopTitle: 'End of the turn',
		stopClaude: 'Claude ends its turn. ',
		stopHooks: '{n} Stop hook(s) run and let it end.',
		stopNoHooks: 'No Stop hook is configured.',
		stopBlocked: 'A Stop hook blocks: Claude goes on working.',
		stopYou: 'The turn ended at your answer, so no Stop hook runs.',
		stopEsc:
			'You interrupted the turn, so no Stop hook runs. Claude keeps the work done so far and waits for your next prompt.',
		queuedTitle: 'Your queued message',
		queued: 'Claude reads it as soon as the tool call finishes, in the same turn: ',
		mention: {
			file: 'Claude Code puts the contents of {path} into the message ({tokens} tokens), without a tool call.',
			directory:
				'Claude Code puts the listing of {path} into the message ({n} entries), not the files’ contents.',
			pathOnly: 'Claude gets only the path {path}: {why}',
			missing: 'There’s no {path}, so the text stays as you typed it.'
		},
		mentionWhy: {
			disabled:
				'CLAUDE_CODE_DISABLE_FILE_MENTIONS is set, so Claude reads it with its own tools if it wants to.',
			denied: 'a Read deny rule matches it, so Claude Code doesn’t include it.',
			binary: 'the Read tool refuses this file type.',
			tooBig: 'the file is larger than 256 KB.',
			overTokens: 'the file is over the Read tool’s token limit.'
		},
		mentionLoads: ' It also adds {files}.'
	}
};

export type Text = typeof en;

const de: Text = {
	intro:
		'Geh eine Night-Train-Sitzung Schritt für Schritt durch: drei Prompts, jeder Tool-Aufruf, den Claude versucht, was Hooks und Berechtigungsprüfung dazu sagen, deine Antworten auf die Abfragen, die Anweisungsdateien, die laden, und wie sich der Kontext füllt. Wähl ein Preset oder änder das Setup, und die Sitzung läuft neu.',
	presets: 'Presets',
	notice: 'Worauf du achten kannst',
	setup: 'Setup',
	edited: 'geändert',
	reset: 'Zurück zum Preset',
	modeFlag: 'Gestartet mit --permission-mode',
	noFlag: 'nicht gesetzt',
	trusted: 'Du hast dem Ordner sleeper vertraut',
	openInLab: 'Das Preset dieses Setups im Config Lab öffnen',
	files: 'Dateien und was jeder Hook zurückgibt',
	answers: 'Deine Antworten',
	answersNote: 'Was du antwortest, wenn ein Aufruf fragt. Änder eine, und die Sitzung läuft neu.',
	noPrompts: 'In dieser Sitzung fragt kein Aufruf.',
	player: {
		label: 'Sitzungs-Player',
		first: 'Zum Anfang',
		prev: 'Einen Schritt zurück',
		next: 'Nächster Schritt',
		last: 'Zum Ende',
		step: 'Schritt {i} von {n}',
		replay: 'Noch mal'
	},
	transcript: 'Sitzung',
	notMade: 'Nicht erreicht: Der Zug endete vorher.',
	context: {
		title: 'Kontextfenster',
		used: '{used} von {window} Tokens bis zur Komprimierung',
		trigger: 'komprimiert bei etwa {trigger}',
		source: {
			env: 'aus CLAUDE_CODE_AUTO_COMPACT_WINDOW',
			flag: 'aus --autocompact',
			perModel: 'aus /autocompact',
			setting: 'aus autoCompactWindow',
			auto: 'auto: 400K bei einem 1M-Modell',
			default200K: '200K (1M-Kontext abgeschaltet)',
			modelLimit: 'das Fenster des Modells'
		},
		parts: {
			system: 'Systemprompt und Umgebung',
			memory: 'Anweisungsdateien',
			tools: 'Tools und Skills',
			prompt: 'Deine Prompts',
			response: 'Claudes Text',
			toolCall: 'Tool-Aufrufe',
			toolResult: 'Tool-Ergebnisse',
			hook: 'Hook-Ausgaben',
			skill: 'Skills',
			summary: 'Zusammenfassung'
		}
	},
	detail: {
		title: 'Dieser Schritt',
		decision: 'Entscheidung',
		hooks: '{event}-Hooks',
		noHooks: 'Für dieses Event ist keiner eingerichtet.',
		runs: 'läuft',
		exit: 'Exit {exit}',
		skipped: 'übersprungen: {why}',
		hookSays: 'Claude sieht: {text}',
		youSee: 'Du siehst: {text}',
		prompt: 'Die Abfrage',
		yourAnswer: 'deine Antwort',
		notOffered:
			'Du hast {answer} gewählt, aber diese Abfrage bietet das nicht an: stattdessen Yes.',
		memory: 'Anweisungsdateien, die laden',
		saved: 'In .claude/settings.local.json gespeichert: {rules}',
		mode: 'Modus: {mode}'
	},
	status: {
		ran: 'läuft',
		approved: 'von dir freigegeben',
		denied: 'abgelehnt',
		refused: 'von dir abgelehnt',
		canceled: 'du hast Esc gedrückt'
	},
	answer: {
		yes: 'Yes',
		yesSave: 'Yes, and don’t ask again',
		yesSession: 'Yes, für den Rest dieser Sitzung',
		yesAuto: 'Yes, and switch to auto mode',
		no: 'No',
		noComment: 'No, mit Kommentar',
		esc: 'Esc'
	},
	cap: {
		startTitle: 'Claude Code startet',
		start:
			'Die Sitzung startet im Modus {mode} ({modeFrom}). Bevor du tippst, laden {files} in den Kontext.',
		modeFlag: 'von --permission-mode',
		modeFile: 'aus {file}',
		modeDefault: 'keine Datei setzt einen Modus',
		startHook: ' Ein SessionStart-Hook ergänzt seine Ausgabe.',
		promptTitle: 'Dein Prompt',
		switched: 'Du wechselst vorher mit Shift+Tab von {from} zu {mode}. ',
		blocked: 'Ein UserPromptSubmit-Hook blockiert den Prompt: Claude sieht ihn nie. ',
		ran: 'Er läuft. ',
		approved: 'Claude Code fragt, du antwortest {answer}, und er läuft. ',
		denied: 'Er läuft nicht. ',
		refused: 'Claude Code fragt, du antwortest {answer}: Er läuft nicht. ',
		canceled: 'Er startet, und du drückst Esc: Claude Code bricht ihn ab. ',
		sessionApproved:
			'Er läuft ohne Abfrage: Du hast diese Datei vorhin für den Rest der Sitzung freigegeben. ',
		ends: 'Claude beendet den Zug hier.',
		goesOn: 'Claude bekommt die Ablehnung als Ergebnis des Aufrufs und macht weiter.',
		failed: 'Er schlägt fehl, also laufen PostToolUseFailure-Hooks statt PostToolUse. ',
		loads: 'Er lädt {files}. ',
		saves: '{rules} kommt in .claude/settings.local.json. ',
		postContext: 'Ein {event}-Hook ergänzt Kontext für Claude. ',
		sayTitle: 'Claude',
		compactTitle: 'Auto-Komprimierung',
		compact:
			'Der Kontext hält {before} Tokens, über dem Auslöser bei etwa {trigger}. Vor der nächsten Anfrage fasst Claude Code das Gespräch zusammen: Der Startinhalt lädt neu, {n} Einträge gehen in der Zusammenfassung auf, und bei Bedarf geladene Dateien laden wieder, sobald Claude sie das nächste Mal anfasst.',
		compactHook: ' Ein SessionStart-Hook mit dem Matcher compact ergänzt seine Ausgabe erneut.',
		stopTitle: 'Ende des Zugs',
		stopClaude: 'Claude beendet den Zug. ',
		stopHooks: '{n} Stop-Hook(s) laufen und lassen ihn enden.',
		stopNoHooks: 'Es ist kein Stop-Hook eingerichtet.',
		stopBlocked: 'Ein Stop-Hook blockiert: Claude arbeitet weiter.',
		stopYou: 'Der Zug endete bei deiner Antwort, also läuft kein Stop-Hook.',
		stopEsc:
			'Du hast den Zug unterbrochen, also läuft kein Stop-Hook. Claude behält, was schon erledigt ist, und wartet auf deinen nächsten Prompt.',
		queuedTitle: 'Deine eingereihte Nachricht',
		queued: 'Claude liest sie, sobald der Tool-Aufruf fertig ist, im selben Zug: ',
		mention: {
			file: 'Claude Code legt den Inhalt von {path} in die Nachricht ({tokens} Tokens), ohne Tool-Aufruf.',
			directory:
				'Claude Code legt die Liste von {path} in die Nachricht ({n} Einträge), nicht die Inhalte der Dateien.',
			pathOnly: 'Claude bekommt nur den Pfad {path}: {why}',
			missing: 'Es gibt kein {path}, also bleibt der Text, wie du ihn getippt hast.'
		},
		mentionWhy: {
			disabled:
				'CLAUDE_CODE_DISABLE_FILE_MENTIONS ist gesetzt, also liest Claude die Datei bei Bedarf mit seinen eigenen Tools.',
			denied: 'Eine Read-Deny-Regel passt, also fügt Claude Code sie nicht ein.',
			binary: 'Das Read-Tool lehnt diesen Dateityp ab.',
			tooBig: 'Die Datei ist größer als 256 KB.',
			overTokens: 'Die Datei liegt über dem Token-Limit des Read-Tools.'
		},
		mentionLoads: ' Dazu kommt {files}.'
	}
};

export const text = { en, de };

export function fill(template: string, vars: Record<string, string | number>): string {
	return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
