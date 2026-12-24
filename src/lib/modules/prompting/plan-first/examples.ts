// prompting/plan-first: one task in sleeper (the fare breakdown in the agency export) and a fact only
// you know: the agencies parse exactly six CSV columns. Straight in, Claude adds two columns; you
// course-correct with a follow-up message, with /rewind and a better prompt, or with /clear and a
// better prompt. Or you ask for a plan first and correct the plan. Claude's steps are a script; what
// the simulators decide is the context, the permissions, the checkpoints (sim/session/checkpoints)
// and the files. The edits are real code: plan-first.test.ts applies them to a copy of the starter
// and runs its tests.
// Docs: best-practices#steer-the-session, #brainstorm-with-claude-first, #write-a-specific-prompt;
// checkpointing#rewind-and-summarize; commands (/clear).

import type { Localized } from '#lib/i18n/langs.ts';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { ClaudeStep, Script, ScriptTurn, ToolStep } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';

/** `lab/plan-first.json`: the tests may run without a prompt. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"]
  }
}`;

export type Approach = 'correct' | 'rewind' | 'clear' | 'plan';
export const approaches: Approach[] = ['correct', 'rewind', 'clear', 'plan'];

export const prompts: Record<string, Localized> = {
	first: {
		en: 'Add the fare breakdown (base fare and surcharge) to the agency export, then run the tests.',
		de: 'Füg dem Agentur-Export die Aufschlüsselung des Preises hinzu (Grundpreis und Zuschlag) und führ dann die Tests aus.'
	},
	correction: {
		en: 'The agencies parse exactly six columns, so leave the CSV as it is. Write the breakdown to a second file instead, one line per booking code.',
		de: 'Die Agenturen lesen genau sechs Spalten ein, lass die CSV also, wie sie ist. Schreib die Aufschlüsselung stattdessen in eine zweite Datei, eine Zeile pro Buchungscode.'
	},
	better: {
		en: 'Add the fare breakdown (base fare and surcharge) to the agency export as a second file, one line per booking code. The agencies parse exactly six columns, so leave the existing CSV as it is. Then run the tests.',
		de: 'Füg dem Agentur-Export die Aufschlüsselung des Preises (Grundpreis und Zuschlag) als zweite Datei hinzu, eine Zeile pro Buchungscode. Die Agenturen lesen genau sechs Spalten ein, lass die bestehende CSV also, wie sie ist. Führ dann die Tests aus.'
	},
	plan: {
		en: 'Plan how to add the fare breakdown (base fare and surcharge) to the agency export. Don’t edit anything yet.',
		de: 'Plane, wie du dem Agentur-Export die Aufschlüsselung des Preises (Grundpreis und Zuschlag) hinzufügst. Bearbeite noch nichts.'
	},
	replan: {
		en: 'The agencies parse exactly six columns, so the CSV stays as it is. Put the breakdown in a second file, one line per booking code, and update the plan.',
		de: 'Die Agenturen lesen genau sechs Spalten ein, die CSV bleibt also, wie sie ist. Leg die Aufschlüsselung in eine zweite Datei, eine Zeile pro Buchungscode, und pass den Plan an.'
	},
	go: { en: 'Go ahead, then run the tests.', de: 'Leg los und führ danach die Tests aus.' }
};

export const says: Record<string, Localized> = {
	done1: {
		en: 'Bookings now keep their base fare and surcharge, and the export has two new columns, base_eur and surcharge_eur. npm test passes.',
		de: 'Buchungen behalten jetzt Grundpreis und Zuschlag, und der Export hat zwei neue Spalten, base_eur und surcharge_eur. npm test läuft durch.'
	},
	done2: {
		en: 'The export is back to its six columns. The breakdown goes to a second file: toBreakdownCsv() writes code, base_eur, surcharge_eur and total_eur per booking. npm test passes.',
		de: 'Der Export hat wieder seine sechs Spalten. Die Aufschlüsselung kommt in eine zweite Datei: toBreakdownCsv() schreibt code, base_eur, surcharge_eur und total_eur pro Buchung. npm test läuft durch.'
	},
	doneBetter: {
		en: 'Bookings now keep their base fare and surcharge. toBreakdownCsv() writes the breakdown as a second file, one line per booking code; the export keeps its six columns. npm test passes.',
		de: 'Buchungen behalten jetzt Grundpreis und Zuschlag. toBreakdownCsv() schreibt die Aufschlüsselung als zweite Datei, eine Zeile pro Buchungscode; der Export behält seine sechs Spalten. npm test läuft durch.'
	},
	doneClear: {
		en: 'The export had two extra columns, base_eur and surcharge_eur. I removed them, so it has its six columns again. Bookings already keep their base fare and surcharge; toBreakdownCsv() writes the breakdown as a second file, one line per booking code. npm test passes.',
		de: 'Der Export hatte zwei zusätzliche Spalten, base_eur und surcharge_eur. Ich habe sie entfernt, er hat also wieder seine sechs Spalten. Buchungen behalten Grundpreis und Zuschlag schon; toBreakdownCsv() schreibt die Aufschlüsselung als zweite Datei, eine Zeile pro Buchungscode. npm test läuft durch.'
	},
	plan1: {
		en: 'Plan: 1. Keep baseCents and surchargeCents on each Booking (src/booking.ts). 2. Add base_eur and surcharge_eur columns to the export’s CSV. 3. Update test/agency-export.test.ts and run npm test.',
		de: 'Plan: 1. baseCents und surchargeCents an jeder Booking behalten (src/booking.ts). 2. Die Spalten base_eur und surcharge_eur zur CSV des Exports hinzufügen. 3. test/agency-export.test.ts anpassen und npm test ausführen.'
	},
	plan2: {
		en: 'Updated plan: 1. Keep baseCents and surchargeCents on each Booking. 2. Leave toCsv() and its six columns as they are; add toBreakdownCsv() for a second file with code, base_eur, surcharge_eur and total_eur. 3. Add a test for it and run npm test.',
		de: 'Neuer Plan: 1. baseCents und surchargeCents an jeder Booking behalten. 2. toCsv() und seine sechs Spalten lassen, wie sie sind; toBreakdownCsv() für eine zweite Datei mit code, base_eur, surcharge_eur und total_eur hinzufügen. 3. Einen Test dafür schreiben und npm test ausführen.'
	}
};

/** What `npm test` prints at the end (shortened). */
export const testOutput = 'ℹ fail 0';

// The code. Each edit is a list of replacements in the starter's file.
type Replace = [from: string, to: string];
const EXPORT = 'tools/agency-export/src/export.ts';
const BOOKING = 'src/booking.ts';
const TEST = 'test/agency-export.test.ts';
export const paths = { BOOKING, EXPORT, TEST };

export const replacements: Record<string, { path: string; edits: Replace[] }> = {
	booking: {
		path: BOOKING,
		edits: [
			[
				'\tplaces: string[];\n\ttotalCents: number;\n}',
				'\tplaces: string[];\n\tbaseCents: number;\n\tsurchargeCents: number;\n\ttotalCents: number;\n}'
			],
			[
				'\t\t\ttotalCents: price.totalCents\n',
				'\t\t\tbaseCents: price.baseCents,\n\t\t\tsurchargeCents: price.surchargeCents,\n\t\t\ttotalCents: price.totalCents\n'
			]
		]
	},
	columns: {
		path: EXPORT,
		edits: [
			[
				"export const HEADER = 'code,route,date,class,places,total_eur';",
				"export const HEADER = 'code,route,date,class,places,total_eur,base_eur,surcharge_eur';"
			],
			[
				'\t\t\t(b.totalCents / 100).toFixed(2)\n',
				'\t\t\t(b.totalCents / 100).toFixed(2),\n\t\t\t(b.baseCents / 100).toFixed(2),\n\t\t\t(b.surchargeCents / 100).toFixed(2)\n'
			]
		]
	},
	columnsTest: {
		path: TEST,
		edits: [
			[
				"\t\t\tplaces: ['4-01-1', '4-01-2'],\n",
				"\t\t\tplaces: ['4-01-1', '4-01-2'],\n\t\t\tbaseCents: 48_720,\n\t\t\tsurchargeCents: 0,\n"
			],
			['sleeper,4-01-1 4-01-2,487.20\\n`', 'sleeper,4-01-1 4-01-2,487.20,487.20,0.00\\n`']
		]
	},
	second: {
		path: EXPORT,
		edits: [
			[
				"\treturn [HEADER, ...lines].join('\\n') + '\\n';\n}\n",
				"\treturn [HEADER, ...lines].join('\\n') + '\\n';\n}\n\n/** The fare breakdown, a second file next to the export: one line per booking code. */\nexport const BREAKDOWN_HEADER = 'code,base_eur,surcharge_eur,total_eur';\n\nexport function toBreakdownCsv(bookings: Booking[]): string {\n\tconst euros = (cents: number) => (cents / 100).toFixed(2);\n\tconst lines = bookings.map((b) =>\n\t\t[b.code, euros(b.baseCents), euros(b.surchargeCents), euros(b.totalCents)].join(',')\n\t);\n\treturn [BREAKDOWN_HEADER, ...lines].join('\\n') + '\\n';\n}\n"
			]
		]
	},
	secondTest: {
		path: TEST,
		edits: [
			[
				"import { HEADER, toCsv } from '../tools/agency-export/src/export.ts';",
				"import { BREAKDOWN_HEADER, HEADER, toBreakdownCsv, toCsv } from '../tools/agency-export/src/export.ts';"
			],
			[
				"\t\t\tplaces: ['4-01-1', '4-01-2'],\n",
				"\t\t\tplaces: ['4-01-1', '4-01-2'],\n\t\t\tbaseCents: 48_720,\n\t\t\tsurchargeCents: 0,\n"
			],
			[
				'\tassert.equal(csv, `${HEADER}\\nNT401-0310-0001,NT401,2027-03-10,sleeper,4-01-1 4-01-2,487.20\\n`);\n});\n',
				"\tassert.equal(csv, `${HEADER}\\nNT401-0310-0001,NT401,2027-03-10,sleeper,4-01-1 4-01-2,487.20\\n`);\n});\n\ntest('the breakdown file has one line per booking code', () => {\n\tconst csv = toBreakdownCsv([\n\t\t{\n\t\t\tcode: 'NT401-0710-0002',\n\t\t\trouteId: 'NT401',\n\t\t\ttravelDate: '2027-07-10',\n\t\t\tcls: 'sleeper',\n\t\t\tplaces: ['4-02-1'],\n\t\t\tbaseCents: 24_360,\n\t\t\tsurchargeCents: 3_654,\n\t\t\ttotalCents: 28_014\n\t\t}\n\t]);\n\tassert.equal(csv, `${BREAKDOWN_HEADER}\\nNT401-0710-0002,243.60,36.54,280.14\\n`);\n});\n"
			]
		]
	}
};

/** `text` with the replacements applied; throws if one doesn't match. */
export function applyEdits(text: string, edits: Replace[]): string {
	return edits.reduce((t, [from, to]) => {
		if (!t.includes(from)) throw new Error(`no match: ${from.slice(0, 40)}`);
		return t.replace(from, to);
	}, text);
}

const S = starterFiles;
const apply = (name: string, base?: string) =>
	applyEdits(base ?? S[replacements[name].path], replacements[name].edits);

/** Every version of the three files the sessions write. */
export const versions = {
	booking: apply('booking'),
	exportColumns: apply('columns'),
	testColumns: apply('columnsTest'),
	exportSecond: apply('second'),
	testSecond: apply('secondTest')
};

/** Where the starter repo sits in the simulated session. */
export const ROOT = '/home/you/sleeper';

const say = (id: string): ClaudeStep => ({ kind: 'say', id, tokens: estimateTokens(says[id].en) });
const tool = (id: string, call: ToolStep['call'], tokens: number): ToolStep => ({
	kind: 'tool',
	id,
	call,
	result: { tokens }
});
const read = (id: string, path: string, text = S[path]) =>
	tool(id, { tool: 'Read', path }, estimateTokens(text));
const edit = (id: string, path: string, content: string): ClaudeStep => ({
	...tool(id, { tool: 'Edit', path }, 120),
	writes: { [`${ROOT}/${path}`]: content }
});
const npmTest = (id: string) =>
	tool(id, { tool: 'Bash', command: 'npm test' }, estimateTokens(testOutput) + 300);

const reads = (exportText = S[EXPORT], bookingText = S[BOOKING], testText = S[TEST]) => [
	read('readExport', EXPORT, exportText),
	read('readBooking', BOOKING, bookingText),
	read('readTest', TEST, testText)
];
const turn = (id: string, steps: ClaudeStep[]): ScriptTurn => ({
	id,
	tokens: estimateTokens(prompts[id].en),
	steps
});

/** Straight in: Claude adds two columns, the tests pass. */
const firstTurn = turn('first', [
	...reads(),
	edit('editBooking', BOOKING, versions.booking),
	edit('editExport', EXPORT, versions.exportColumns),
	edit('editTest', TEST, versions.testColumns),
	npmTest('test'),
	say('done1')
]);

/** The prompt that folds in what you learned, on the starter as it was (after /rewind). */
const betterTurn = turn('better', [
	...reads(),
	edit('editBooking', BOOKING, versions.booking),
	edit('editExport', EXPORT, versions.exportSecond),
	edit('editTest', TEST, versions.testSecond),
	npmTest('test'),
	say('doneBetter')
]);

/** The same prompt after /clear: the first attempt's edits are still in the files. */
const betterAfterClear: ScriptTurn = {
	...betterTurn,
	steps: [
		...reads(versions.exportColumns, versions.booking, versions.testColumns),
		edit('editExport', EXPORT, versions.exportSecond),
		edit('editTest', TEST, versions.testSecond),
		npmTest('test'),
		say('doneClear')
	]
};

const base = {
	startup: [{ label: 'system', part: 'system' as const, tokens: 4_200 }],
	summaryTokens: 2_000
};

/** The sessions of an approach: one, or two with /rewind or /clear in between. */
export function scriptsFor(approach: Approach): Script[] {
	switch (approach) {
		case 'correct':
			return [
				{
					...base,
					turns: [
						firstTurn,
						turn('correction', [
							edit('editExport2', EXPORT, versions.exportSecond),
							edit('editTest2', TEST, versions.testSecond),
							npmTest('test2'),
							say('done2')
						])
					]
				}
			];
		case 'rewind':
			return [
				{ ...base, turns: [firstTurn] },
				{ ...base, turns: [betterTurn] }
			];
		case 'clear':
			return [
				{ ...base, turns: [firstTurn] },
				{ ...base, turns: [betterAfterClear] }
			];
		case 'plan':
			return [
				{
					...base,
					turns: [
						turn('plan', [...reads(), say('plan1')]),
						turn('replan', [say('plan2')]),
						turn('go', [
							edit('editBooking', BOOKING, versions.booking),
							edit('editExport', EXPORT, versions.exportSecond),
							edit('editTest', TEST, versions.testSecond),
							npmTest('test'),
							say('doneBetter')
						])
					]
				}
			];
	}
}

export const terminal = {
	start: 'claude --permission-mode acceptEdits --settings lab/plan-first.json',
	prompt: prompts.plan.en
};
