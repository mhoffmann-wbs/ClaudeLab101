// prompting/specific: the couchette prompt from claude/tool-loop, taken apart. You switch its three
// parts on and off (what: the rate; where: nothing, the path, or `@src/fares.ts`; how Claude will know
// it worked: run the tests) and watch one way the session goes. Claude's steps are a script, as in
// every module: what the model would really do isn't simulated. What is: the `@` (sim/mentions via
// sim/session), the permission decisions, the context, and the test runs (pinned by running the
// starter's tests on a copy in specific.test.ts).
// Docs: best-practices#write-a-specific-prompt, #tell-claude-what-it-cant-see,
// #give-claude-a-check-to-run; common-workflows#reference-files-and-directories.

import type { Lang, Localized } from '#lib/i18n/langs.ts';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { ClaudeStep, Script, ToolStep } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';

/** `lab/specific.json`: the tests may run without a prompt; `.env` stays unread. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"],
    "deny": ["Read(./.env)"]
  }
}`;

export type Where = 'none' | 'path' | 'mention';
export const wheres: Where[] = ['none', 'path', 'mention'];

export interface Parts {
	/** Say what: the rate, which isn't in the repo. */
	what: boolean;
	/** Say where: nothing, the path, or an `@` mention. */
	where: Where;
	/** Say how Claude will know it worked: run the tests. */
	check: boolean;
}

export const FULL: Parts = { what: true, where: 'mention', check: true };

/** The prompt the parts make. All on with `path` is claude/tool-loop's change prompt. */
export function promptText(p: Parts, lang: Lang): string {
	const file = p.where === 'path' ? 'src/fares.ts' : p.where === 'mention' ? '@src/fares.ts' : '';
	if (lang === 'de')
		return (
			`Füg ${file ? `in ${file} ` : ''}Liegewagen-Tarife ${p.what ? 'mit 14 Cent pro km ' : ''}hinzu` +
			`${p.check ? ' und führ dann die Tests aus' : ''}.`
		);
	return (
		`Add couchette fares${file ? ` to ${file}` : ''}${p.what ? ' at 14 cents per km' : ''}` +
		`${p.check ? ', then run the tests' : ''}.`
	);
}

export const says: Record<string, Localized> = {
	askRate: {
		en: 'src/fares.ts has a rate per km for seats (9 cents) and sleepers (21 cents), but none for couchettes, and nothing in the repo says what one should cost. What rate per km should couchettes have?',
		de: 'src/fares.ts hat einen Preis pro km für Sitzplätze (9 Cent) und Schlafwagen (21 Cent), aber keinen für Liegewagen, und nichts im Repo sagt, was einer kosten soll. Welchen Preis pro km sollen Liegewagen haben?'
	},
	doneUnchecked: {
		en: 'Couchettes now cost 14 cents per km in src/fares.ts.',
		de: 'Liegewagen kosten jetzt 14 Cent pro km in src/fares.ts.'
	},
	done: {
		en: 'Couchettes now cost 14 cents per km. The old test expected couchettes to have no fare, so I replaced it with one for the new fare: NT401 costs €162.40. npm test passes.',
		de: 'Liegewagen kosten jetzt 14 Cent pro km. Der alte Test hat erwartet, dass Liegewagen keinen Tarif haben, also habe ich ihn durch einen für den neuen Tarif ersetzt: NT401 kostet 162,40 €. npm test läuft durch.'
	}
};

/** What a tool prints (shortened), per step. */
export const outputs: Record<string, { pass?: boolean; text: string }> = {
	findFares: { text: 'src/cabins.ts\nsrc/fares.ts\nsrc/seatmap.ts' },
	test1: {
		pass: false,
		text: '✖ couchettes have no fare yet\n  AssertionError [ERR_ASSERTION]: Missing expected exception.\nℹ fail 1'
	},
	test2: { pass: true, text: 'ℹ fail 0' }
};

/** Where the starter repo sits in the simulated session. */
export const ROOT = '/home/you/sleeper';

const size = (path: string) => estimateTokens(starterFiles[path]);
const say = (id: string): ClaudeStep => ({ kind: 'say', id, tokens: estimateTokens(says[id].en) });
const tool = (id: string, call: ToolStep['call'], tokens: number): ClaudeStep => ({
	kind: 'tool',
	id,
	call,
	result: { tokens }
});
const read = (id: string, path: string) => tool(id, { tool: 'Read', path }, size(path));
const edit = (id: string, path: string): ClaudeStep => ({
	...(tool(id, { tool: 'Edit', path }, 120) as ToolStep),
	writes: { [`${ROOT}/${path}`]: `${path}, edited` }
});
const npmTest = (id: string) =>
	tool(id, { tool: 'Bash', command: 'npm test' }, estimateTokens(outputs[id].text) + 300);
const grep = tool(
	'findFares',
	{ tool: 'Grep', path: 'src', input: { pattern: 'couchette' } },
	estimateTokens(outputs.findFares.text)
);

/** Claude's steps for a prompt made of these parts: one way the session goes. */
export function stepsFor(p: Parts): ClaudeStep[] {
	const gather =
		p.where === 'none'
			? [grep, read('readFares', 'src/fares.ts')]
			: p.where === 'path'
				? [read('readFares', 'src/fares.ts')]
				: [];
	if (!p.what) return [...gather, say('askRate')];
	if (!p.check) return [...gather, edit('editFares', 'src/fares.ts'), say('doneUnchecked')];
	return [
		...gather,
		read('readTest', 'test/fares.test.ts'),
		edit('editFares', 'src/fares.ts'),
		npmTest('test1'),
		edit('editTest', 'test/fares.test.ts'),
		npmTest('test2'),
		say('done')
	];
}

export function scriptFor(p: Parts): Script {
	return {
		startup: [{ label: 'system', part: 'system', tokens: 4_200 }],
		summaryTokens: 2_000,
		turns: [
			{
				id: 'prompt',
				tokens: estimateTokens(promptText(p, 'en')),
				mentions: p.where === 'mention' ? ['src/fares.ts'] : undefined,
				steps: stepsFor(p)
			}
		]
	};
}

/** The files you can point an `@` at in the second panel. */
export const targets = ['src/fares.ts', 'migrations/001_routes.sql', 'src', '.env'] as const;
export type Target = (typeof targets)[number];

/** Where you set CLAUDE_CODE_DISABLE_FILE_MENTIONS=1, if anywhere. */
export type VarAt = 'nowhere' | 'shell' | 'user' | 'project';
export const varAts: VarAt[] = ['nowhere', 'shell', 'user', 'project'];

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
	}
};

export const terminal = {
	start: 'claude --permission-mode acceptEdits --settings lab/specific.json',
	vague: 'Add couchette fares.',
	prompt: promptText(FULL, 'en')
};
