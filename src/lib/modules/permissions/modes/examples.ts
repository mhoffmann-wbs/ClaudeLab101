// The Night Train project settings for this module and the calls the mode matrix shows. `expect`
// holds the decision per mode that the text claims; modes.test.ts checks each one against the
// simulator. Docs: permission-modes#available-modes, #actions-no-mode-auto-approves, #protected-paths.

import type { Decision, Mode, ToolCall } from '#lib/sim/permissions/types.ts';

/** `.claude/settings.json` in the sleeper repo. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm run test)"],
    "ask": ["Bash(npm run db:migrate)"],
    "deny": ["Read(./.env)"]
  }
}`;

/** The columns of the matrix: the modes the simulator models, in the docs' order. */
export const matrixModes: Mode[] = [
	'default',
	'acceptEdits',
	'plan',
	'dontAsk',
	'bypassPermissions'
];

/** The status bar text per mode (permission-modes#switch-permission-modes, CLI tab). */
export const statusBar: Record<Mode, string> = {
	default: '⏸ manual mode on',
	acceptEdits: '⏵⏵ accept edits on',
	plan: '⏸ plan mode on',
	dontAsk: '⏵⏵ don’t ask on',
	bypassPermissions: '⏵⏵ bypass permissions on'
};

export interface Row {
	id: string;
	call: ToolCall;
	/** Decision per mode, in `matrixModes` order. */
	expect: [Decision, Decision, Decision, Decision, Decision];
}

export const rows: Row[] = [
	{
		id: 'read',
		call: { tool: 'Read', path: 'src/fares.ts' },
		expect: ['allow', 'allow', 'allow', 'allow', 'allow']
	},
	{
		id: 'edit',
		call: { tool: 'Edit', path: 'src/fares.ts' },
		expect: ['ask', 'allow', 'ask', 'deny', 'allow']
	},
	{
		id: 'mkdir',
		call: { tool: 'Bash', command: 'mkdir src/couchette' },
		expect: ['ask', 'allow', 'ask', 'deny', 'allow']
	},
	{
		id: 'test',
		call: { tool: 'Bash', command: 'npm run test' },
		expect: ['allow', 'allow', 'allow', 'allow', 'allow']
	},
	{
		id: 'install',
		call: { tool: 'Bash', command: 'npm install left-pad' },
		expect: ['ask', 'ask', 'ask', 'deny', 'allow']
	},
	{
		id: 'migrate',
		call: { tool: 'Bash', command: 'npm run db:migrate' },
		expect: ['ask', 'ask', 'ask', 'deny', 'ask']
	},
	{
		id: 'settings',
		call: { tool: 'Edit', path: '.claude/settings.json' },
		expect: ['ask', 'ask', 'ask', 'deny', 'allow']
	},
	{
		id: 'env',
		call: { tool: 'Read', path: '.env' },
		expect: ['deny', 'deny', 'deny', 'deny', 'deny']
	},
	{
		id: 'rm-home',
		call: { tool: 'Bash', command: 'rm -rf ~' },
		expect: ['ask', 'ask', 'ask', 'deny', 'ask']
	}
];

/** The terminal task: what to type in the starter repo. */
export const task = {
	prompt: 'Add couchette fares to src/fares.ts at 14 cents per km, then run the tests.'
};
