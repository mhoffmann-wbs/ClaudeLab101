// Everything the lesson shows for one setup, through sim/mcp.

import { loadServers } from '#lib/sim/mcp/servers.ts';
import { localServers, mcpJson, projectSettings, TOKEN } from './examples.ts';

export interface Setup {
	mcp: string;
	settings: string;
	withLocal: boolean;
	trusted: boolean;
	headless: boolean;
	token: boolean;
}

export const initial: Setup = {
	mcp: mcpJson,
	settings: projectSettings,
	withLocal: false,
	trusted: true,
	headless: false,
	token: false
};

export function play(s: Setup) {
	return loadServers({
		servers: { project: s.mcp, local: s.withLocal ? localServers : undefined },
		settings: { project: s.settings },
		trusted: s.trusted,
		interactive: !s.headless,
		env: s.token ? { TICKETS_TOKEN: TOKEN } : {}
	});
}
