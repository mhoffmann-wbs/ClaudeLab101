// One Night Train session, step by step, for the context lesson. Repo files are sized from the
// starter repo with sim/context's rough estimate; the rest are illustrative, like the docs' own table
// (context-window#what-the-timeline-shows). context.test.ts pins what the text claims.

import { estimateTokens, type Part } from '#lib/sim/context/budget.ts';
import { starterFiles } from '#lib/starter/files.ts';

export interface Step {
	id: string;
	part: Part;
	tokens: number;
	/** Loaded before you type: reloads after compaction. */
	startup?: boolean;
	label: { en: string; de: string };
}

const file = (path: string) => estimateTokens(starterFiles[path]);

export const model = 'claude-opus-5-5';
/** Tokens of a compaction summary (illustrative; the docs' example has 1,725). */
export const SUMMARY_TOKENS = 2_000;

export const firstPrompt =
	'Add couchette fares to src/fares.ts at 14 cents per km, then run the tests.';
export const secondPrompt =
	'Group bookings on NT401 dropped in March. Go through the booking logs in logs/ and find out why.';

const logs = (id: string, en: string, de: string): Step => ({
	id,
	part: 'toolResult',
	tokens: 92_000,
	label: { en: `Read 10 booking logs (${en})`, de: `10 Buchungslogs lesen (${de})` }
});

export const steps: Step[] = [
	{
		id: 'system',
		part: 'system',
		tokens: 4_200,
		startup: true,
		label: { en: 'System prompt', de: 'Systemprompt' }
	},
	{
		id: 'env',
		part: 'system',
		tokens: 280,
		startup: true,
		label: { en: 'Environment info', de: 'Umgebungsinfos' }
	},
	{
		id: 'skills',
		part: 'tools',
		tokens: 450,
		startup: true,
		label: { en: 'Skill descriptions', de: 'Skill-Beschreibungen' }
	},
	{
		id: 'claude-md',
		part: 'memory',
		tokens: file('CLAUDE.md'),
		startup: true,
		label: { en: 'CLAUDE.md', de: 'CLAUDE.md' }
	},
	{
		id: 'testing-rule',
		part: 'memory',
		tokens: file('.claude/rules/testing.md'),
		startup: true,
		label: { en: 'Rule testing.md', de: 'Regel testing.md' }
	},
	{
		id: 'prompt-1',
		part: 'prompt',
		tokens: estimateTokens(firstPrompt),
		label: { en: 'Your prompt', de: 'Dein Prompt' }
	},
	{
		id: 'read-fares',
		part: 'toolResult',
		tokens: file('src/fares.ts'),
		label: { en: 'Read src/fares.ts', de: 'src/fares.ts lesen' }
	},
	{
		id: 'fares-rule',
		part: 'memory',
		tokens: file('.claude/rules/fares.md'),
		label: { en: 'Rule fares.md (path-scoped)', de: 'Regel fares.md (pfadbezogen)' }
	},
	{
		id: 'read-test',
		part: 'toolResult',
		tokens: file('test/fares.test.ts'),
		label: { en: 'Read test/fares.test.ts', de: 'test/fares.test.ts lesen' }
	},
	{
		id: 'edit',
		part: 'toolCall',
		tokens: 300,
		label: { en: 'Edit src/fares.ts', de: 'src/fares.ts bearbeiten' }
	},
	{
		id: 'npm-test',
		part: 'toolResult',
		tokens: 1_200,
		label: { en: 'npm test output', de: 'Ausgabe von npm test' }
	},
	{
		id: 'summary-1',
		part: 'response',
		tokens: 400,
		label: { en: 'Claude’s summary of its change', de: 'Claudes Zusammenfassung der Änderung' }
	},
	{
		id: 'prompt-2',
		part: 'prompt',
		tokens: estimateTokens(secondPrompt),
		label: { en: 'Your next prompt', de: 'Dein nächster Prompt' }
	},
	logs('logs-jan', 'January', 'Januar'),
	logs('logs-feb', 'February', 'Februar'),
	logs('logs-mar', 'March', 'März'),
	logs('logs-apr', 'April', 'April'),
	{
		id: 'answer',
		part: 'response',
		tokens: 900,
		label: { en: 'Claude’s answer', de: 'Claudes Antwort' }
	}
];

/** The terminal task: what to send, then which commands to run. */
export const task = {
	prompt: 'Read src/fares.ts and explain in three sentences how a quote is calculated.'
};
