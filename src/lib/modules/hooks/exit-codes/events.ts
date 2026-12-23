// The per-event table of the lesson: what exit code 2 (with a message on stderr) does on the events
// sim/hooks models, as hooks#exit-code-2-behavior-per-event says. exit-codes.test.ts checks every row
// against sim/hooks' combine.

export interface EventRow {
	event: string;
	/** The action stops (or, for Stop, Claude keeps going instead of ending the turn). */
	stops: boolean;
	/** Who reads the stderr. */
	goesTo: 'claude' | 'you' | 'nobody';
}

export const eventRows: EventRow[] = [
	{ event: 'SessionStart', stops: false, goesTo: 'you' },
	{ event: 'UserPromptSubmit', stops: true, goesTo: 'you' },
	{ event: 'PreToolUse', stops: true, goesTo: 'claude' },
	{ event: 'PostToolUse', stops: false, goesTo: 'claude' },
	{ event: 'Stop', stops: true, goesTo: 'claude' }
];
