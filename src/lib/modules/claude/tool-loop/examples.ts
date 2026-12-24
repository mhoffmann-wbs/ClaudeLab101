// claude/tool-loop: one prompt, played as the agentic loop. A question only gathers context; the
// couchette change gathers, acts and verifies, and its first test run fails (the starter's
// `couchettes have no fare yet` test), so Claude goes round again. You can step in while that test
// run is going: Esc, or a queued message. tool-loop.test.ts plays it through sim/session and pins
// what the text claims, including the starter's real test failure.
// Docs: how-claude-code-works#the-agentic-loop, #tools, #interrupt-and-steer;
// interactive-mode#queue-messages-while-claude-works.

import type { Localized } from '#lib/i18n/langs.ts';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { ClaudeStep, Interject, Script, ToolStep } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';

/** `lab/tool-loop.json`: the tests may run without a prompt. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"]
  }
}`;

export type Task = 'question' | 'change';
export const tasks: Task[] = ['question', 'change'];

export const prompts: Record<string, Localized> = {
	question: {
		en: 'How does quote() in src/fares.ts work out a fare? Answer in three sentences.',
		de: 'Wie berechnet quote() in src/fares.ts einen Fahrpreis? Antworte in drei Sätzen.'
	},
	change: {
		en: 'Add couchette fares to src/fares.ts at 14 cents per km, then run the tests.',
		de: 'Füg in src/fares.ts Liegewagen-Tarife mit 14 Cent pro km hinzu und führ dann die Tests aus.'
	},
	'test1:queued': {
		en: 'Use NT432 for the new test, not NT401.',
		de: 'Nimm NT432 für den neuen Test, nicht NT401.'
	}
};

export const says: Record<string, Localized> = {
	answer: {
		en: 'quote() multiplies the route’s distance by the cabin class’s cents per km and the number of passengers. The legacy tariff then adds a surcharge by month and class, plus a cabin supplement when you book the whole cabin. The total is base plus surcharge, in euro cents.',
		de: 'quote() multipliziert die Entfernung der Route mit den Cent pro km der Wagenklasse und der Zahl der Reisenden. Der alte Tarif schlägt dann einen Zuschlag nach Monat und Klasse auf, dazu einen Abteilzuschlag, wenn du das ganze Abteil buchst. Der Gesamtpreis ist Grundpreis plus Zuschlag, in Euro-Cent.'
	},
	done: {
		en: 'Couchettes now cost 14 cents per km. The old test expected couchettes to have no fare, so I replaced it with one for the new fare: NT401 costs €162.40. npm test passes.',
		de: 'Liegewagen kosten jetzt 14 Cent pro km. Der alte Test hat erwartet, dass Liegewagen keinen Tarif haben, also habe ich ihn durch einen für den neuen Tarif ersetzt: NT401 kostet 162,40 €. npm test läuft durch.'
	},
	doneNt432: {
		en: 'Couchettes now cost 14 cents per km. The old test expected couchettes to have no fare; as you asked, its replacement checks NT432: €131.60. npm test passes.',
		de: 'Liegewagen kosten jetzt 14 Cent pro km. Der alte Test hat erwartet, dass Liegewagen keinen Tarif haben; wie gewünscht prüft sein Ersatz NT432: 131,60 €. npm test läuft durch.'
	}
};

/** What `npm test` prints (shortened), per run. */
export const outputs: Record<string, { pass: boolean; text: string }> = {
	test1: {
		pass: false,
		text: '✖ couchettes have no fare yet\n  AssertionError [ERR_ASSERTION]: Missing expected exception.\nℹ fail 1'
	},
	test2: { pass: true, text: 'ℹ fail 0' }
};

/** The three phases of the loop (how-claude-code-works#the-agentic-loop). */
export type Phase = 'gather' | 'act' | 'verify';
export const phaseOf: Record<string, Phase> = {
	readFares: 'gather',
	readTariff: 'gather',
	readTest: 'gather',
	editFares: 'act',
	editTest: 'act',
	test1: 'verify',
	test2: 'verify'
};

const size = (path: string) => estimateTokens(starterFiles[path]);
const say = (id: string): ClaudeStep => ({ kind: 'say', id, tokens: estimateTokens(says[id].en) });
const tool = (id: string, call: ToolStep['call'], tokens: number): ClaudeStep => ({
	kind: 'tool',
	id,
	call,
	result: { tokens }
});
const read = (id: string, path: string) => tool(id, { tool: 'Read', path }, size(path));
/** Where the starter repo sits in the simulated session. */
export const ROOT = '/home/you/sleeper';
const edit = (id: string, path: string): ClaudeStep => ({
	...(tool(id, { tool: 'Edit', path }, 120) as ToolStep),
	writes: { [`${ROOT}/${path}`]: `${path}, edited` }
});
const npmTest = (id: string) =>
	tool(id, { tool: 'Bash', command: 'npm test' }, estimateTokens(outputs[id].text) + 300);

const steps: Record<Task, ClaudeStep[]> = {
	question: [
		read('readFares', 'src/fares.ts'),
		read('readTariff', 'src/legacy/tariff.cjs'),
		say('answer')
	],
	change: [
		read('readFares', 'src/fares.ts'),
		read('readTest', 'test/fares.test.ts'),
		edit('editFares', 'src/fares.ts'),
		npmTest('test1'),
		edit('editTest', 'test/fares.test.ts'),
		npmTest('test2'),
		say('done')
	]
};

export function scriptFor(task: Task): Script {
	return {
		startup: [{ label: 'system', part: 'system', tokens: 4_200 }],
		summaryTokens: 2_000,
		turns: [{ id: task, tokens: estimateTokens(prompts[task].en), steps: steps[task] }]
	};
}

/** What you do while the first `npm test` of the change runs. */
export type StepIn = 'nothing' | 'esc' | 'queue';
export const stepIns: StepIn[] = ['nothing', 'esc', 'queue'];
export const STEP_IN_AT = 'test1';

export function interjectFor(stepIn: StepIn): Interject | undefined {
	if (stepIn === 'esc') return { at: STEP_IN_AT, kind: 'esc' };
	if (stepIn === 'queue')
		return {
			at: STEP_IN_AT,
			kind: 'queue',
			tokens: estimateTokens(prompts['test1:queued'].en),
			steps: [edit('editTest', 'test/fares.test.ts'), npmTest('test2'), say('doneNt432')]
		};
	return undefined;
}

/** Claude's edits, for the test that applies them to a copy of the starter and runs npm test. */
export const edits = {
	fares: {
		path: 'src/fares.ts',
		from: '\tsleeper: 21\n\t// TODO: couchette fares (the couchette cars run, but nobody can book them yet)\n',
		to: '\tsleeper: 21,\n\tcouchette: 14\n'
	},
	test: {
		path: 'test/fares.test.ts',
		from: "test('couchettes have no fare yet', () => {\n\tassert.throws(() => quote('NT401', 'couchette', 1, march), /No fare for couchette/);\n});",
		to: "test('a couchette costs 14 cents per km', () => {\n\tassert.equal(quote('NT401', 'couchette', 1, march).baseCents, 16_240);\n});"
	},
	/** The test as your queued message asks for it. */
	testNt432:
		"test('a couchette costs 14 cents per km', () => {\n\tassert.equal(quote('NT432', 'couchette', 1, march).baseCents, 13_160);\n});"
};

export const terminal = {
	start: 'claude --permission-mode acceptEdits --settings lab/tool-loop.json',
	prompt: prompts.change.en
};
