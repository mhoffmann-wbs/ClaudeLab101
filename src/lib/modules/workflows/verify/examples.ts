// The session of workflows/verify: a couple booked into a sleeper can end up in two cabins
// (createBooking takes the first free beds, wherever they are). Three prompts ask for the same fix
// with more or less of a check, and the script fixes what Claude does for each; verify.test.ts plays
// them through sim/session and pins what the text claims, including that the starter really has the
// bug and that its tests pass anyway.
// Docs: best-practices#give-claude-a-check-to-run, common-workflows#work-with-tests.

import type { Localized } from '#lib/i18n/langs.ts';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { ClaudeStep, Script, ToolStep } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';

/** `lab/verify.json`: the tests may run. The lesson can leave the rule out. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"]
  }
}`;

export const settingsWithout = String.raw`{}`;

export type Check = 'none' | 'run' | 'testFirst';
export const checks: Check[] = ['none', 'run', 'testFirst'];

const bug: Localized = {
	en: 'A couple booking a sleeper can end up in two different cabins. Fix createBooking in src/booking.ts so that two people always share one cabin.',
	de: 'Ein Paar, das einen Schlafwagen bucht, landet manchmal in zwei verschiedenen Abteilen. Repariere createBooking in src/booking.ts, sodass zwei Personen immer ein Abteil teilen.'
};

const extra: Record<Check, Localized> = {
	none: { en: '', de: '' },
	run: {
		en: ' Run npm test afterwards and keep going until it passes.',
		de: ' Führ danach npm test aus und mach weiter, bis es durchläuft.'
	},
	testFirst: {
		en: ' First add a test to test/booking.test.ts that shows the bug, and run it to see it fail. Then fix it and run npm test until everything passes.',
		de: ' Schreib zuerst einen Test in test/booking.test.ts, der den Fehler zeigt, und führ ihn aus, damit du ihn fehlschlagen siehst. Dann repariere den Fehler und führ npm test aus, bis alles durchläuft.'
	}
};

export const prompts: Record<Check, Localized> = {
	none: bug,
	run: { en: bug.en + extra.run.en, de: bug.de + extra.run.de },
	testFirst: { en: bug.en + extra.testFirst.en, de: bug.de + extra.testFirst.de }
};

export const says: Record<string, Localized> = {
	none: {
		en: 'Fixed: createBooking now looks for a cabin with enough free beds before it assigns any.',
		de: 'Repariert: createBooking sucht jetzt erst ein Abteil mit genug freien Betten, bevor es welche vergibt.'
	},
	run: {
		en: 'Fixed, and npm test passes: 16 tests, 0 failures.',
		de: 'Repariert, und npm test läuft durch: 16 Tests, 0 Fehler.'
	},
	testFirst: {
		en: 'The new test “a couple shares one cabin when the first one is half taken” failed before the fix (it got 4-01-2 and 4-02-1) and passes now. npm test: 17 tests, 0 failures.',
		de: 'Der neue Test „a couple shares one cabin when the first one is half taken“ ist vor der Reparatur fehlgeschlagen (er bekam 4-01-2 und 4-02-1) und läuft jetzt durch. npm test: 17 Tests, 0 Fehler.'
	}
};

/** What `npm test` prints, per test run of the script (shortened). */
export const outputs: Record<string, { pass: boolean; text: string }> = {
	test: { pass: true, text: 'ℹ tests 16\nℹ pass 16\nℹ fail 0' },
	testRed: {
		pass: false,
		text: "✖ a couple shares one cabin when the first one is half taken\n  + actual - expected\n  + [ '4-01-2', '4-02-1' ]\n  - [ '4-02-1', '4-02-2' ]\nℹ tests 17\nℹ pass 16\nℹ fail 1"
	},
	testGreen: { pass: true, text: 'ℹ tests 17\nℹ pass 17\nℹ fail 0' }
};

const size = (path: string) => estimateTokens(starterFiles[path]);
const say = (id: string): ClaudeStep => ({ kind: 'say', id, tokens: estimateTokens(says[id].en) });
const tool = (id: string, call: ToolStep['call'], tokens: number): ClaudeStep => ({
	kind: 'tool',
	id,
	call,
	result: { tokens }
});
const readBooking = tool(
	'readBooking',
	{ tool: 'Read', path: 'src/booking.ts' },
	size('src/booking.ts')
);
const editBooking = tool('editBooking', { tool: 'Edit', path: 'src/booking.ts' }, 300);
const npmTest = (id: string) =>
	tool(id, { tool: 'Bash', command: 'npm test' }, estimateTokens(outputs[id].text) + 400);

const steps: Record<Check, ClaudeStep[]> = {
	none: [readBooking, editBooking, say('none')],
	run: [readBooking, editBooking, npmTest('test'), say('run')],
	testFirst: [
		readBooking,
		tool('readTest', { tool: 'Read', path: 'test/booking.test.ts' }, size('test/booking.test.ts')),
		tool('editTest', { tool: 'Edit', path: 'test/booking.test.ts' }, 350),
		npmTest('testRed'),
		editBooking,
		npmTest('testGreen'),
		say('testFirst')
	]
};

export function scriptFor(check: Check): Script {
	return {
		startup: [{ label: 'system', part: 'system', tokens: 4_200 }],
		summaryTokens: 2_000,
		turns: [{ id: 'fix', tokens: estimateTokens(prompts[check].en), steps: steps[check] }]
	};
}

/** The terminal task. */
export const task = { prompt: prompts.testFirst.en };
