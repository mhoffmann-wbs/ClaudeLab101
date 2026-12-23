// The Config Lab page's strings. `de` is typed against `en`.

const en = {
	setup: 'Setup',
	presets: 'Presets',
	notice: 'What to look at',
	edited: 'edited',
	reset: 'Back to the preset',
	trusted: 'You trusted the sleeper folder',
	modeFlag: 'Started with --permission-mode',
	noFlag: 'not set',
	files: 'Files',
	hooks: 'What each hook returns',
	hooksNote: 'Hooks don’t run in the lab: you choose each PreToolUse hook’s exit code.',
	noHooks: 'No PreToolUse hook is configured.',
	exit: { 0: '0: success', 1: '1: error, the call goes ahead', 2: '2: block' },
	calls: 'Calls',
	callsNote: 'Pick a call to see why it gets its decision.',
	own: 'Your own call',
	ownPlaceholder: 'Read(src/routes.ts) or git status',
	ownHint: 'Tool(input), or a plain command for Bash. File paths are relative to sleeper/.',
	why: 'Why'
};

export type Text = typeof en;

const de: Text = {
	setup: 'Setup',
	presets: 'Presets',
	notice: 'Worauf du achten kannst',
	edited: 'geändert',
	reset: 'Zurück zum Preset',
	trusted: 'Du hast dem Ordner sleeper vertraut',
	modeFlag: 'Gestartet mit --permission-mode',
	noFlag: 'nicht gesetzt',
	files: 'Dateien',
	hooks: 'Was jeder Hook zurückgibt',
	hooksNote: 'Hooks laufen im Lab nicht: du wählst den Exit-Code jedes PreToolUse-Hooks.',
	noHooks: 'Es ist kein PreToolUse-Hook eingerichtet.',
	exit: { 0: '0: Erfolg', 1: '1: Fehler, der Aufruf läuft weiter', 2: '2: blockieren' },
	calls: 'Aufrufe',
	callsNote: 'Wähl einen Aufruf, um zu sehen, warum er seine Entscheidung bekommt.',
	own: 'Dein eigener Aufruf',
	ownPlaceholder: 'Read(src/routes.ts) oder git status',
	ownHint: 'Tool(Eingabe) oder ein einfacher Befehl für Bash. Dateipfade sind relativ zu sleeper/.',
	why: 'Warum'
};

export const text = { en, de };
