// mcp/servers: the team's `.mcp.json` (the starter's timetable server plus a remote tickets server),
// the project's `.claude/settings.json` that approves one of them, and your own local-scope tickets
// entry. servers.test.ts pins what the text claims through sim/mcp (play.ts).
// Docs: mcp#mcp-installation-scopes, #scope-hierarchy-and-precedence, #project-scope,
// #project-server-approvals-and-workspace-trust, #environment-variable-expansion-in-mcp-json.

export const mcpJson = String.raw`{
  "mcpServers": {
    "timetable": {
      "command": "node",
      "args": ["tools/timetable-mcp.ts"]
    },
    "tickets": {
      "type": "http",
      "url": "${'$'}{TICKETS_URL:-https://tickets.nighttrain.example/mcp}",
      "headers": { "Authorization": "Bearer ${'$'}{TICKETS_TOKEN}" }
    }
  }
}
`;

export const projectSettings = String.raw`{
  "enabledMcpjsonServers": ["timetable"]
}
`;

/** Your own entry in `~/.claude.json` for this project (local scope), added with
 * `claude mcp add --transport http tickets https://staging.tickets.nighttrain.example/mcp`. */
export const localServers = String.raw`{
  "tickets": {
    "type": "http",
    "url": "https://staging.tickets.nighttrain.example/mcp"
  }
}
`;

/** The tools each server offers (the timetable's are the starter's). */
export const serverTools: Record<string, string[]> = {
	timetable: ['departures', 'route'],
	tickets: ['search', 'refund']
};

export const TOKEN = 'nt_live_4f9c';

/** The TryThis edit. */
export const tries = {
	rejectTickets: projectSettings.replace(
		'["timetable"]',
		'["timetable"],\n  "disabledMcpjsonServers": ["tickets"]'
	)
};

export const addCommand = 'claude mcp add --scope project timetable -- node tools/timetable-mcp.ts';
export const terminalPrompt = 'Which night trains leave Zurich tonight? Use the timetable server.';
