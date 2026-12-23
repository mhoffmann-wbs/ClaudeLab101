// The Night Train repo's project settings for this module, and the tool calls the lesson throws at
// them. `expect` is what the text claims; allow-deny.test.ts checks every claim against the simulator.

import type { Decision, Reason, ToolCall } from '#lib/sim/permissions/types.ts';

/** `.claude/settings.json` in the sleeper repo. */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm run *)", "Bash(git commit *)"],
    "ask": ["Bash(npm run db:migrate *)"],
    "deny": ["Bash(git push *)", "Read(./.env)"]
  }
}`;

export interface Scenario {
	id: string;
	call: ToolCall;
	expect: { decision: Decision; reason: Reason; rule?: string };
}

export const scenarios: Scenario[] = [
	{
		id: 'test',
		call: { tool: 'Bash', command: 'npm run test' },
		expect: { decision: 'allow', reason: 'allowRule', rule: 'Bash(npm run *)' }
	},
	{
		id: 'npm-test',
		call: { tool: 'Bash', command: 'npm test' },
		expect: { decision: 'ask', reason: 'prompt' }
	},
	{
		id: 'migrate',
		call: { tool: 'Bash', command: 'npm run db:migrate' },
		expect: { decision: 'ask', reason: 'askRule', rule: 'Bash(npm run db:migrate *)' }
	},
	{
		id: 'commit',
		call: { tool: 'Bash', command: 'git commit -m "Add couchette fares"' },
		expect: { decision: 'allow', reason: 'allowRule', rule: 'Bash(git commit *)' }
	},
	{
		id: 'push',
		call: { tool: 'Bash', command: 'git push origin main' },
		expect: { decision: 'deny', reason: 'denyRule', rule: 'Bash(git push *)' }
	},
	{
		id: 'test-and-push',
		call: { tool: 'Bash', command: 'npm run test && git push' },
		expect: { decision: 'deny', reason: 'denyRule', rule: 'Bash(git push *)' }
	},
	{
		id: 'push-other-form',
		call: { tool: 'Bash', command: 'git -C . push' },
		expect: { decision: 'ask', reason: 'prompt' }
	},
	{
		id: 'status',
		call: { tool: 'Bash', command: 'git status' },
		expect: { decision: 'allow', reason: 'readOnly' }
	},
	{
		id: 'read-env',
		call: { tool: 'Read', path: '.env' },
		expect: { decision: 'deny', reason: 'denyRule', rule: 'Read(./.env)' }
	},
	{
		id: 'edit',
		call: { tool: 'Edit', path: 'src/fares.ts' },
		expect: { decision: 'ask', reason: 'prompt' }
	}
];

/** The terminal task: what to type in the starter repo. */
export const task = {
	prompt: 'Run the tests, then push the branch.'
};
