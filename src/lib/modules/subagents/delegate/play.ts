// The main conversation and the subagent for one choice: who searches and what the task asks back.
// Sizes from examples.ts; what the subagent starts with from sim/agents/startup; windows from
// sim/context.

import { builtins } from '#lib/sim/agents/define.ts';
import { subagentModel } from '#lib/sim/agents/model.ts';
import { subagentStartup, type LeftOut } from '#lib/sim/agents/startup.ts';
import {
	compactWindow,
	usage,
	type CompactWindow,
	type ContextItem,
	type Usage
} from '#lib/sim/context/budget.ts';
import {
	ANSWER_TOKENS,
	before,
	CALL_TOKENS,
	FAILED_TOKENS,
	GREP_TOKENS,
	MODEL,
	SUMMARY_TOKENS,
	sub,
	TASK_TOKENS,
	type Report,
	type Worker
} from './examples.ts';

export interface Played {
	main: { items: ContextItem[]; usage: Usage; window: CompactWindow; added: number };
	sub?: {
		items: ContextItem[];
		usage: Usage;
		window: CompactWindow;
		leftOut: LeftOut[];
		model: string;
	};
}

const start: ContextItem[] = [
	{ label: 'system', part: 'system', tokens: before.system, startup: true },
	{ label: 'CLAUDE.md', part: 'memory', tokens: before.memory, startup: true },
	{ label: 'earlier turns', part: 'prompt', tokens: before.conversation }
];

export function play(worker: Worker, report: Report): Played {
	const window = compactWindow({ model: MODEL });
	const question: ContextItem = { label: 'your prompt', part: 'prompt', tokens: 45 };
	const reply: ContextItem = { label: 'answer', part: 'response', tokens: ANSWER_TOKENS };
	const grep: ContextItem[] = [
		{ label: 'grep', part: 'toolCall', tokens: CALL_TOKENS },
		{ label: 'grep output', part: 'toolResult', tokens: GREP_TOKENS }
	];
	const back = report === 'summary' ? SUMMARY_TOKENS : FAILED_TOKENS;
	if (worker === 'main') {
		const items = [...start, question, ...grep, reply];
		return {
			main: { items, usage: usage(items), window, added: usage(items).total - usage(start).total }
		};
	}
	const def = builtins.find((b) => b.name === worker)!;
	const model = subagentModel({ parent: MODEL, builtinExplorePlan: worker === 'Explore' }).model;
	const startup = subagentStartup(def, {
		systemTokens: sub.system,
		taskTokens: TASK_TOKENS,
		claudeMdTokens: before.memory,
		gitStatusTokens: sub.gitStatus
	});
	const subItems = [
		...startup.items,
		...grep,
		{ label: 'report', part: 'response', tokens: back } as ContextItem
	];
	const mainItems: ContextItem[] = [
		...start,
		question,
		{ label: 'Agent call (the task)', part: 'toolCall', tokens: TASK_TOKENS },
		{ label: 'subagent report', part: 'toolResult', tokens: back },
		reply
	];
	return {
		main: {
			items: mainItems,
			usage: usage(mainItems),
			window,
			added: usage(mainItems).total - usage(start).total
		},
		sub: {
			items: subItems,
			usage: usage(subItems),
			window: compactWindow({ model }),
			leftOut: startup.leftOut,
			model
		}
	};
}
