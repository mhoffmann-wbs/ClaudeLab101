// The Night Train task for workflows/plan-mode: couchette fares, done as explore → plan → code →
// commit. The explore calls run in plan mode; the approval option you pick sets the mode for the
// code and commit calls (permission-modes#review-and-approve-a-plan: "Approving a plan exits plan
// mode and switches the session to the permission mode each approve option describes"). `expect`
// holds the decision the text claims; plan-mode.test.ts checks each one against sim/permissions.
//
// Modelled as in sim/permissions/decide.ts: plan mode without the auto mode classifier, so the
// first approve option reads "Yes, auto-accept edits" (the label when auto mode isn't available).

import type { Decision, Mode, ToolCall } from '#lib/sim/permissions/types.ts';

/** `lab/plan-mode.json`: the tests may run. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"]
  }
}`;

export type Choice = 'autoAccept' | 'manual' | 'keepPlanning';

/** The approval prompt's options, as Claude Code shows them, and the mode each one switches to. */
export const choices: { id: Choice; label: string; mode: Mode }[] = [
	{ id: 'autoAccept', label: 'Yes, auto-accept edits', mode: 'acceptEdits' },
	{ id: 'manual', label: 'Yes, manually approve edits', mode: 'default' },
	{ id: 'keepPlanning', label: 'No, keep planning', mode: 'plan' }
];

export interface Step {
	id: string;
	call: ToolCall;
	/** The decision per approval option (the explore steps run in plan mode before the prompt). */
	expect: Record<Choice, Decision>;
}

const same = (d: Decision): Record<Choice, Decision> => ({
	autoAccept: d,
	manual: d,
	keepPlanning: d
});

export const explore: Step[] = [
	{ id: 'readFares', call: { tool: 'Read', path: 'src/fares.ts' }, expect: same('allow') },
	{ id: 'readTest', call: { tool: 'Read', path: 'test/fares.test.ts' }, expect: same('allow') },
	{
		id: 'grep',
		call: { tool: 'Bash', command: 'grep -rn couchette src test' },
		expect: same('allow')
	},
	{ id: 'test', call: { tool: 'Bash', command: 'npm test' }, expect: same('allow') }
];

export const code: Step[] = [
	{
		id: 'editFares',
		call: { tool: 'Edit', path: 'src/fares.ts' },
		expect: { autoAccept: 'allow', manual: 'ask', keepPlanning: 'ask' }
	},
	{
		id: 'editTest',
		call: { tool: 'Edit', path: 'test/fares.test.ts' },
		expect: { autoAccept: 'allow', manual: 'ask', keepPlanning: 'ask' }
	},
	{ id: 'test2', call: { tool: 'Bash', command: 'npm test' }, expect: same('allow') }
];

export const commit: Step[] = [
	{
		id: 'add',
		call: { tool: 'Bash', command: 'git add src/fares.ts test/fares.test.ts' },
		expect: same('ask')
	},
	{
		id: 'commit',
		call: { tool: 'Bash', command: 'git commit -m "Add couchette fares"' },
		expect: same('ask')
	}
];

/** The plan Claude presents at the end of the planning phase. */
export const plan = {
	en: [
		'Add `couchette: 14` to `CENTS_PER_KM` in `src/fares.ts` and drop the TODO.',
		'Replace the test “couchettes have no fare yet” in `test/fares.test.ts` with one that checks a couchette quote on NT401.',
		'Run `npm test`, then commit both files.'
	],
	de: [
		'`couchette: 14` in `CENTS_PER_KM` in `src/fares.ts` eintragen und das TODO entfernen.',
		'Den Test „couchettes have no fare yet“ in `test/fares.test.ts` durch einen ersetzen, der einen Liegewagen-Preis auf NT401 prüft.',
		'`npm test` ausführen, dann beide Dateien committen.'
	]
};

/** The TryThis settings: allow rules for the commit, and an allow rule for every edit. */
export const tryCommitRules = ['Bash(npm test)', 'Bash(git add *)', 'Bash(git commit *)'];
export const tryEditRule = ['Bash(npm test)', 'Edit'];

export const task = {
	prompt:
		'Add couchette fares at 14 cents per km. Read src/fares.ts and its tests first, then show me a plan.'
};
