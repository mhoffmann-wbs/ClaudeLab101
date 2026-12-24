// mcp/permissions: the two servers from mcp/servers (timetable, tickets) with their tools, the
// project's permission rules for them, and the calls Claude might make. `expect` is what the text
// claims in default mode; permissions.test.ts checks it and the TryThis answers through sim/permissions.
// Docs: permissions#mcp, #tool-name-wildcards, #match-a-parameter-on-an-mcp-tool,
// mcp#require-approval-for-a-specific-tool.

import type { Decision, Reason, ToolCall } from '#lib/sim/permissions/types.ts';

export const settings = String.raw`{
  "permissions": {
    "allow": ["mcp__timetable", "mcp__tickets__search"],
    "deny": ["mcp__tickets__cancel(booking:GRP-*)"]
  }
}
`;

export interface Scenario {
	id: string;
	call: ToolCall;
	expect: { decision: Decision; reason: Reason; rule?: string };
}

export const scenarios: Scenario[] = [
	{
		id: 'departures',
		call: { tool: 'mcp__timetable__departures', input: { city: 'Zurich' } },
		expect: { decision: 'allow', reason: 'allowRule', rule: 'mcp__timetable' }
	},
	{
		id: 'route',
		call: { tool: 'mcp__timetable__route', input: { id: 'NT401' } },
		expect: { decision: 'allow', reason: 'allowRule', rule: 'mcp__timetable' }
	},
	{
		id: 'search',
		call: { tool: 'mcp__tickets__search', input: { booking: 'SLP-2041' } },
		expect: { decision: 'allow', reason: 'allowRule', rule: 'mcp__tickets__search' }
	},
	{
		id: 'cancel',
		call: { tool: 'mcp__tickets__cancel', input: { booking: 'SLP-2041' } },
		expect: { decision: 'ask', reason: 'prompt' }
	},
	{
		id: 'cancel-group',
		call: { tool: 'mcp__tickets__cancel', input: { booking: 'GRP-88' } },
		expect: { decision: 'deny', reason: 'denyRule', rule: 'mcp__tickets__cancel(booking:GRP-*)' }
	},
	{
		id: 'refund',
		call: {
			tool: 'mcp__tickets__refund',
			input: { booking: 'SLP-2041' },
			requiresUserInteraction: true
		},
		expect: { decision: 'ask', reason: 'mcpInteraction' }
	}
];

/** The TryThis edits. */
export const tries = {
	allowCancelSlp: settings.replace(
		'"mcp__tickets__search"]',
		'"mcp__tickets__search", "mcp__tickets__cancel(booking:SLP-*)"]'
	),
	allowAllMcp: settings.replace('"mcp__tickets__search"', '"mcp__*"'),
	allowTickets: settings.replace('"mcp__tickets__search"', '"mcp__tickets__*"')
};

/** The starter's lab files for the terminal task. */
export const labSettings = String.raw`{
  "permissions": {
    "allow": ["mcp__timetable__departures"],
    "deny": ["mcp__timetable__route"]
  }
}
`;
export const labMcp = String.raw`{
  "mcpServers": {
    "timetable": { "command": "node", "args": ["tools/timetable-mcp.ts"] }
  }
}
`;

export const terminalPrompt =
	'Which night trains leave Hamburg, and how long is route NT401 in km? Use the timetable server.';
