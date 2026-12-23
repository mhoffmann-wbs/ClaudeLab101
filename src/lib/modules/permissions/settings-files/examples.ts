// The settings files of one Night Train session, level by level, and the calls the lesson decides
// with what they add up to. `expect` holds the decision the text claims; settings-files.test.ts checks
// each one against sim/settings + sim/permissions. Docs: settings#settings-precedence,
// settings#lists-merge-instead-of-overriding, permissions#settings-precedence,
// settings#a-value-you-set-is-ignored, permissions#project-allow-rules-and-workspace-trust.

import type { Decision, Source, ToolCall } from '#lib/sim/permissions/types.ts';

/** The files as the lesson starts, per level. A level left out has no file. */
export const files: Partial<Record<Source, string>> = {
	user: String.raw`{
  "spinnerTipsEnabled": false,
  "permissions": {
    "allow": ["Bash(git push *)"]
  }
}`,
	project: String.raw`{
  "spinnerTipsEnabled": true,
  "permissions": {
    "allow": ["Bash(npm test)"],
    "ask": ["Bash(npm run db:migrate)"],
    "deny": ["Bash(git push *)", "Read(./.env)"]
  }
}`,
	local: String.raw`{
  "spinnerTipsEnabled": false,
  "permissions": {
    "allow": ["Bash(npm run db:migrate)"],
    "defaultMode": "bypassPermissions"
  }
}`
};

export interface Row {
	id: string;
	call: ToolCall;
	/** Decision with the folder trusted, and before you trust it. */
	expect: { trusted: Decision; untrusted: Decision };
	/** The level of the rule that decides (trusted), if a rule does. */
	ruleFrom?: Source;
}

export const rows: Row[] = [
	{
		id: 'test',
		call: { tool: 'Bash', command: 'npm test' },
		expect: { trusted: 'allow', untrusted: 'ask' },
		ruleFrom: 'project'
	},
	{
		id: 'migrate',
		call: { tool: 'Bash', command: 'npm run db:migrate' },
		expect: { trusted: 'ask', untrusted: 'ask' },
		ruleFrom: 'project'
	},
	{
		id: 'push',
		call: { tool: 'Bash', command: 'git push origin main' },
		expect: { trusted: 'deny', untrusted: 'deny' },
		ruleFrom: 'project'
	},
	{
		id: 'env',
		call: { tool: 'Read', path: '.env' },
		expect: { trusted: 'deny', untrusted: 'deny' },
		ruleFrom: 'project'
	},
	{
		id: 'fares',
		call: { tool: 'Edit', path: 'src/fares.ts' },
		expect: { trusted: 'ask', untrusted: 'ask' }
	}
];

/**
 * The terminal task: a local file you write by hand, and `lab/settings-files.json` (the command line
 * level) with a deny rule for the same command.
 */
export const task = {
	local: String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"]
  }
}`,
	cli: String.raw`{
  "permissions": {
    "deny": ["Bash(npm test)"]
  }
}`,
	prompt: 'Run npm test and tell me how many tests pass.'
};
