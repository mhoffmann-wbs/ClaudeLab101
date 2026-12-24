// claude/tokens: one session in the sleeper repo, two prompts, each a few requests (one per tool
// round), and what happens between them: nothing, a coffee break, `/model sonnet`, `/effort high` or
// `/compact`. Repo files are sized from the starter repo with sim/context's rough estimate; the rest
// is illustrative, like the docs' own table (context-window#what-the-timeline-shows).
// tokens.test.ts pins what the text claims through sim/cache (play.ts).
// Docs: prompt-caching#how-the-cache-is-organized, #actions-that-invalidate-the-cache,
// #cache-lifetime, #which-ttl-each-request-gets; costs#why-usage-climbs-in-a-long-session.

import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { Billing } from '#lib/sim/cache/cache.ts';
import { starterFiles } from '#lib/starter/files.ts';

type Text = { en: string; de: string };

const file = (path: string) => estimateTokens(starterFiles[path]);

/** Both accounts get Opus 5.6 with nothing set (model-config#default-model-setting). */
export const model = 'claude-opus-5-6';
export const sonnet = 'claude-sonnet-5-6';

export const firstPrompt =
	'Add couchette fares to src/fares.ts at 14 cents per km, then run the tests.';
export const secondPrompt = 'Add a test for a couchette fare on NT401 and run the tests again.';

export interface StartBlock {
	id: string;
	layer: 'system' | 'project';
	tokens: number;
	label: Text;
}

/** Loaded before you type: the system prompt layer, then the project context layer. */
export const startBlocks: StartBlock[] = [
	{
		id: 'system',
		layer: 'system',
		tokens: 4_200,
		label: { en: 'System prompt and tools', de: 'Systemprompt und Tools' }
	},
	{ id: 'env', layer: 'system', tokens: 280, label: { en: 'Environment', de: 'Umgebung' } },
	{
		id: 'skills',
		layer: 'system',
		tokens: 450,
		label: { en: 'Skill descriptions', de: 'Skill-Beschreibungen' }
	},
	{
		id: 'claude-md',
		layer: 'project',
		tokens: file('CLAUDE.md'),
		label: { en: 'CLAUDE.md', de: 'CLAUDE.md' }
	},
	{
		id: 'testing-rule',
		layer: 'project',
		tokens: file('.claude/rules/testing.md'),
		label: { en: 'Rule testing.md', de: 'Regel testing.md' }
	}
];

/** One request: Claude's reply (thinking, text, a tool call) and what the tool returns. */
export interface Round {
	/** What Claude does in this request. */
	does: Text;
	output: number;
	/** The tool result appended before the next request. */
	result?: { tokens: number; label: Text };
}

export interface Turn {
	prompt: string;
	rounds: Round[];
}

export const turns: Turn[] = [
	{
		prompt: firstPrompt,
		rounds: [
			{
				does: { en: 'Reads src/fares.ts', de: 'Liest src/fares.ts' },
				output: 250,
				result: {
					tokens: file('src/fares.ts'),
					label: { en: 'src/fares.ts', de: 'src/fares.ts' }
				}
			},
			{
				does: { en: 'Edits src/fares.ts', de: 'Bearbeitet src/fares.ts' },
				output: 600,
				result: { tokens: 60, label: { en: 'Edit applied', de: 'Änderung übernommen' } }
			},
			{
				does: { en: 'Runs npm test', de: 'Führt npm test aus' },
				output: 120,
				result: { tokens: 1_200, label: { en: 'npm test output', de: 'Ausgabe von npm test' } }
			},
			{ does: { en: 'Sums up the change', de: 'Fasst die Änderung zusammen' }, output: 350 }
		]
	},
	{
		prompt: secondPrompt,
		rounds: [
			{
				does: { en: 'Reads test/fares.test.ts', de: 'Liest test/fares.test.ts' },
				output: 200,
				result: {
					tokens: file('test/fares.test.ts'),
					label: { en: 'test/fares.test.ts', de: 'test/fares.test.ts' }
				}
			},
			{
				does: { en: 'Adds the test', de: 'Ergänzt den Test' },
				output: 500,
				result: { tokens: 60, label: { en: 'Edit applied', de: 'Änderung übernommen' } }
			},
			{
				does: { en: 'Runs npm test', de: 'Führt npm test aus' },
				output: 120,
				result: { tokens: 1_300, label: { en: 'npm test output', de: 'Ausgabe von npm test' } }
			},
			{ does: { en: 'Sums up', de: 'Fasst zusammen' }, output: 250 }
		]
	}
];

/** What you do between the two prompts. */
export type Between = 'nothing' | 'break' | 'model' | 'effort' | 'compact';
export const betweens: Between[] = ['nothing', 'break', 'model', 'effort', 'compact'];

export const BREAK_MINUTES = 15;
/** Minutes between two requests in a turn, and between Claude's answer and your next prompt. */
export const STEP_MINUTES = 1;
export const SUMMARY_TOKENS = 1_500;

export interface Setup {
	billing: Billing;
	between: Between;
	/** DISABLE_PROMPT_CACHING=1 */
	disabled: boolean;
}

export const start: Setup = { billing: 'subscription', between: 'nothing', disabled: false };

/** The TryThis setups. */
export const tries = {
	breakSubscription: { ...start, between: 'break' as const },
	breakApiKey: { ...start, billing: 'apiKey' as const, between: 'break' as const },
	sonnet: { ...start, between: 'model' as const },
	effort: { ...start, between: 'effort' as const },
	compact: { ...start, between: 'compact' as const }
};

export const terminal = {
	start: 'claude --permission-mode default',
	prompt: 'Read src/fares.ts and explain in three sentences how a quote is calculated.'
};
