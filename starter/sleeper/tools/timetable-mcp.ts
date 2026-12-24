// A small MCP server for the line's timetable, over stdio, with no dependencies.
// Add it to the project:  claude mcp add --scope project timetable -- node tools/timetable-mcp.ts
// Tools: departures (night trains leaving a city) and route (one route by id).
// Each message is one line of JSON-RPC 2.0 on stdin; each answer one line on stdout.

import { createInterface } from 'node:readline';
import { ROUTES } from '../src/routes.ts';

const TOOLS = [
	{
		name: 'departures',
		description: 'Night trains leaving a city, with departure and arrival times.',
		inputSchema: {
			type: 'object',
			properties: { city: { type: 'string', description: 'For example Hamburg or Zurich' } },
			required: ['city']
		}
	},
	{
		name: 'route',
		description: 'One route by its id, such as NT401.',
		inputSchema: {
			type: 'object',
			properties: { id: { type: 'string' } },
			required: ['id']
		}
	}
];

type Args = Record<string, unknown>;

function call(name: string, args: Args): { text: string; isError?: boolean } {
	if (name === 'departures') {
		const city = String(args.city ?? '').toLowerCase();
		const trains = ROUTES.filter((r) => r.from.toLowerCase() === city);
		if (!trains.length) return { text: `No night train leaves ${args.city}.` };
		return {
			text: trains
				.map((r) => `${r.id} ${r.from} ${r.departs} → ${r.to} ${r.arrives} (+1)`)
				.join('\n')
		};
	}
	if (name === 'route') {
		const r = ROUTES.find((x) => x.id === String(args.id ?? '').toUpperCase());
		if (!r) return { text: `Unknown route ${args.id}`, isError: true };
		return { text: JSON.stringify(r) };
	}
	return { text: `Unknown tool ${name}`, isError: true };
}

function answer(id: unknown, result: unknown) {
	process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}

function fail(id: unknown, code: number, message: string) {
	process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

createInterface({ input: process.stdin }).on('line', (line) => {
	if (!line.trim()) return;
	let msg: { id?: unknown; method?: string; params?: Args };
	try {
		msg = JSON.parse(line);
	} catch {
		return fail(null, -32700, 'Parse error');
	}
	const { id, method, params = {} } = msg;
	if (id === undefined) return; // a notification, such as notifications/initialized
	switch (method) {
		case 'initialize':
			return answer(id, {
				protocolVersion: params.protocolVersion ?? '2025-06-18',
				capabilities: { tools: {} },
				serverInfo: { name: 'timetable', version: '0.1.0' }
			});
		case 'ping':
			return answer(id, {});
		case 'tools/list':
			return answer(id, { tools: TOOLS });
		case 'tools/call': {
			const r = call(String(params.name), (params.arguments ?? {}) as Args);
			return answer(id, { content: [{ type: 'text', text: r.text }], isError: r.isError ?? false });
		}
		default:
			return fail(id, -32601, `Method not found: ${method}`);
	}
});
