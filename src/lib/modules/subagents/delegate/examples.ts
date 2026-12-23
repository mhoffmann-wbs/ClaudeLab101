// The question of subagents/delegate: why did group bookings on NT401 drop in March? The answer is
// in the starter's logs/ (scripts/make_logs.mjs): from 3 March every agency group request for NT401
// goes to couchettes and fails with "No fare for couchette yet". Claude searches the logs itself or
// hands the search to a subagent; delegate.test.ts pins the sizes against the real files and the
// rest through sim/agents and sim/context.
// Docs: sub-agents#what-loads-at-startup, #isolate-high-volume-operations, #run-parallel-research.

import type { Localized } from '#lib/i18n/langs.ts';

export const MODEL = 'claude-opus-5-5';

export type Worker = 'main' | 'Explore' | 'general-purpose';
export const workers: Worker[] = ['main', 'Explore', 'general-purpose'];

export type Report = 'summary' | 'everyLine';
export const reports: Report[] = ['summary', 'everyLine'];

/** What `grep -h NT401 logs/bookings-2026-03-*.log` returns (pinned against the files). */
export const GREP_TOKENS = 146_256;
/** The NT401 lines with "No fare for couchette yet" (quote.failed and booking.failed; pinned). */
export const FAILED_LINES = 430;
export const FAILED_BOOKINGS = 215;
export const FAILED_TOKENS = 16_233;

export const SEARCH = 'grep -h NT401 logs/bookings-2026-03-*.log';

/** The main conversation before the question: startup and two earlier turns. */
export const before = {
	system: 4_200,
	memory: 650,
	conversation: 9_000
};

/** The subagent's own system prompt and environment details, and the git status snapshot (assumed sizes). */
export const sub = { system: 2_800, gitStatus: 250 };

export const task: Record<Report, Localized> = {
	summary: {
		en: 'Find out from logs/bookings-2026-03-*.log why group bookings (3 or more people) on NT401 dropped in March. Report the cause, the date it started, and three example lines.',
		de: 'Finde in logs/bookings-2026-03-*.log heraus, warum Gruppenbuchungen (3 oder mehr Personen) auf NT401 im März eingebrochen sind. Melde die Ursache, das Datum, ab dem es anfing, und drei Beispielzeilen.'
	},
	everyLine: {
		en: 'Find out from logs/bookings-2026-03-*.log why group bookings (3 or more people) on NT401 dropped in March. Report every failing line.',
		de: 'Finde in logs/bookings-2026-03-*.log heraus, warum Gruppenbuchungen (3 oder mehr Personen) auf NT401 im März eingebrochen sind. Melde jede fehlgeschlagene Zeile.'
	}
};

export const TASK_TOKENS = 60;
export const SUMMARY_TOKENS = 320;
export const ANSWER_TOKENS = 120;
export const CALL_TOKENS = 40;

export const answer: Localized = {
	en: 'From 3 March, every agency group request for NT401 goes to couchettes and fails with “No fare for couchette yet”: 215 failed bookings. The last group booking went through on 2 March. src/fares.ts has no couchette fare.',
	de: 'Ab dem 3. März geht jede Gruppenanfrage der Agenturen für NT401 in den Liegewagen und scheitert mit „No fare for couchette yet“: 215 fehlgeschlagene Buchungen. Die letzte Gruppenbuchung ging am 2. März durch. src/fares.ts hat keinen Liegewagen-Tarif.'
};

/** The terminal task. */
export const terminalPrompt =
	'Use a subagent to go through the booking logs in logs/ and find out why group bookings on NT401 dropped in March. Report the cause, the date it started and three example lines.';
