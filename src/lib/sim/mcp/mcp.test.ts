// sim/mcp against the docs' statements and examples (mcp#mcp-installation-scopes and the sections
// cited in servers.ts).

import { describe, expect, it } from 'vitest';
import { expandValue, loadServers, mcpToolName, type LoadInput, type Warning } from './servers.ts';

const stripe = JSON.stringify({ stripe: { type: 'http', url: 'https://mcp.stripe.com' } });
const shared = JSON.stringify({
	mcpServers: { 'shared-server': { type: 'http', url: 'https://example.com/mcp' } }
});
const one = (input: LoadInput, name: string) =>
	loadServers(input).servers.find((s) => s.def.name === name)!;

describe('scopes and precedence (mcp#scope-hierarchy-and-precedence)', () => {
	it('reads ~/.claude.json’s mcpServers object and .mcp.json’s wrapper alike', () => {
		const l = loadServers({ servers: { local: stripe, project: shared } });
		expect(l.servers.map((s) => [s.def.name, s.def.scope])).toEqual([
			['stripe', 'local'],
			['shared-server', 'project']
		]);
	});

	it('the same name connects once, from local over project over user, as a whole entry', () => {
		const user = JSON.stringify({ api: { url: 'https://user.example/mcp', headers: { A: 'x' } } });
		const project = JSON.stringify({ mcpServers: { api: { url: 'https://team.example/mcp' } } });
		const s = one({ servers: { user, project } }, 'api');
		expect(s.def.scope).toBe('project');
		expect(s.expanded.headers).toBeUndefined(); // fields don't merge
		expect(s.shadows.map((d) => d.scope)).toEqual(['user']);
		expect(s.warnings).toEqual([{ kind: 'conflict', detail: 'user' }]);
		const local = JSON.stringify({ api: { url: 'https://team.example/mcp' } });
		const l = one({ servers: { user, project, local } }, 'api');
		expect(l.def.scope).toBe('local');
		// Same endpoint as the project entry: only the user entry conflicts.
		expect(l.warnings).toEqual([{ kind: 'conflict', detail: 'user' }]);
	});

	it('local and user servers need no approval', () => {
		expect(one({ servers: { local: stripe } }, 'stripe')).toMatchObject({
			status: 'connects',
			approval: 'notProject'
		});
	});

	it('reserved names are skipped', () => {
		const l = loadServers({ servers: { user: JSON.stringify({ workspace: { command: 'x' } }) } });
		expect(l.servers).toEqual([]);
		expect(l.skipped).toEqual([{ name: 'workspace', scope: 'user', reason: 'reservedName' }]);
	});

	it('the tool name is mcp__server__tool', () => {
		expect(mcpToolName('github', 'get_issue')).toBe('mcp__github__get_issue');
	});
});

describe('.mcp.json approvals (mcp#project-scope, settings-reference)', () => {
	const base = { servers: { project: shared } };
	const set = (o: object) => JSON.stringify(o);

	it('interactive sessions ask; claude -p loads it without asking', () => {
		expect(one(base, 'shared-server')).toMatchObject({ status: 'asks', approval: 'nobody' });
		expect(one({ ...base, interactive: false }, 'shared-server')).toMatchObject({
			status: 'connects',
			approval: 'headless'
		});
	});

	it('disabledMcpjsonServers rejects in every mode, from any file, over every approval', () => {
		const settings = {
			project: set({ disabledMcpjsonServers: ['shared-server'] }),
			user: set({ enabledMcpjsonServers: ['shared-server'], enableAllProjectMcpServers: true })
		};
		for (const interactive of [true, false])
			for (const trusted of [true, false])
				expect(one({ ...base, settings, interactive, trusted }, 'shared-server')).toMatchObject({
					status: 'rejected',
					approvalFrom: 'project'
				});
	});

	it('an approval committed to the project file is ignored until you trust the folder', () => {
		const settings = { project: set({ enabledMcpjsonServers: ['shared-server'] }) };
		const untrusted = loadServers({ ...base, settings, trusted: false });
		expect(untrusted.servers[0].status).toBe('asks');
		expect(untrusted.ignored).toEqual([
			{ source: 'project', key: 'enabledMcpjsonServers', reason: 'untrusted' }
		]);
		expect(one({ ...base, settings, trusted: true }, 'shared-server')).toMatchObject({
			status: 'connects',
			approval: 'enabledBy',
			approvalFrom: 'project'
		});
	});

	it('untrusted, user, managed and --settings still approve; the local file waits', () => {
		for (const source of ['user', 'managed', 'cli'] as const)
			expect(
				one(
					{
						...base,
						trusted: false,
						settings: { [source]: set({ enableAllProjectMcpServers: true }) }
					},
					'shared-server'
				).status
			).toBe('connects');
		expect(
			one(
				{
					...base,
					trusted: false,
					settings: { local: set({ enabledMcpjsonServers: ['shared-server'] }) }
				},
				'shared-server'
			).status
		).toBe('asks');
	});

	it('enableAllProjectMcpServers: trusted, a higher false beats a lower true; untrusted, any true', () => {
		const settings = {
			cli: set({ enableAllProjectMcpServers: false }),
			user: set({ enableAllProjectMcpServers: true })
		};
		expect(one({ ...base, settings, trusted: true }, 'shared-server').status).toBe('asks');
		expect(one({ ...base, settings, trusted: false }, 'shared-server')).toMatchObject({
			status: 'connects',
			approval: 'allBy',
			approvalFrom: 'user'
		});
	});
});

describe('${VAR} expansion (mcp#environment-variable-expansion-in-mcp-json)', () => {
	const apiServer = JSON.stringify({
		mcpServers: {
			'api-server': {
				type: 'http',
				url: '${API_BASE_URL:-https://api.example.com}/mcp',
				headers: { Authorization: 'Bearer ${API_KEY}' }
			}
		}
	});
	const run = (env: Record<string, string>) =>
		one({ servers: { project: apiServer }, env }, 'api-server');

	it('the docs’ example: default URL, key from API_KEY', () => {
		const s = run({ API_KEY: 'k1' });
		expect(s.expanded.url).toBe('https://api.example.com/mcp');
		expect(s.expanded.headers).toEqual({ Authorization: 'Bearer k1' });
		expect(s.warnings).toEqual([]);
	});

	it('unset without a default: stays as written, with a warning', () => {
		const s = run({});
		expect(s.expanded.headers).toEqual({ Authorization: 'Bearer ${API_KEY}' });
		expect(s.warnings).toEqual([{ kind: 'missingVar', detail: 'API_KEY' }]);
	});

	it('an empty value counts as set: the URL becomes /mcp', () => {
		expect(run({ API_BASE_URL: '', API_KEY: 'k' }).expanded.url).toBe('/mcp');
	});

	it('credential variables read as empty toward a remote server, default ignored', () => {
		const w: Warning[] = [];
		expect(
			expandValue('Bearer ${ANTHROPIC_AUTH_TOKEN}', { ANTHROPIC_AUTH_TOKEN: 't' }, true, w)
		).toBe('Bearer ');
		expect(expandValue('${NPM_TOKEN:-x}', {}, true, [])).toBe('');
		expect(
			expandValue('${ANTHROPIC_BASE_URL}/mcp', { ANTHROPIC_BASE_URL: 'https://gw' }, true, [])
		).toBe('https://gw/mcp');
		// A local server's env still gets it.
		expect(expandValue('${NPM_TOKEN}', { NPM_TOKEN: 'n' }, false, [])).toBe('n');
	});

	it('stdio: command, args and env expand', () => {
		const project = JSON.stringify({
			mcpServers: {
				db: { command: '${NODE:-node}', args: ['${DIR}/db.ts'], env: { URL: '${DB_URL}' } }
			}
		});
		const s = one({ servers: { project }, env: { DIR: '/srv', DB_URL: 'sqlite:x' } }, 'db');
		expect(s.expanded).toMatchObject({
			command: 'node',
			args: ['/srv/db.ts'],
			env: { URL: 'sqlite:x' }
		});
	});
});
