// sim/plugins against the docs' statements and examples (plugins/loading, plugins/install,
// plugins/components and settings-reference#enabledplugins, cited in plugins.ts).

import { describe, expect, it } from 'vitest';
import {
	agentMention,
	agentName,
	componentNames,
	installPlugin,
	loadPlugins,
	mcpServerName,
	mcpToolName,
	parseId,
	skillCommand,
	type LoadInput
} from './plugins.ts';

const set = (o: object) => JSON.stringify(o);
const enabled = (o: Record<string, boolean>) => set({ enabledPlugins: o });
const catalogs = {
	'your-org': { formatter: { name: 'formatter', skills: ['format'] } },
	'example-marketplace': { hello: { name: 'hello-plugin', skills: ['greet'] } }
};
const one = (input: LoadInput, id: string) => loadPlugins(input).plugins.find((p) => p.id === id)!;

describe('ids and names (plugins/loading#find-where-a-plugin-came-from)', () => {
	it('an id is <name>@<origin>', () => {
		expect(parseId('formatter@your-org')).toEqual({ name: 'formatter', marketplace: 'your-org' });
	});

	it('enabledPlugins uses the entry name, components the manifest name', () => {
		const p = one(
			{
				settings: { user: enabled({ 'hello@example-marketplace': true }) },
				installed: ['hello@example-marketplace'],
				catalogs
			},
			'hello@example-marketplace'
		);
		expect(p.name).toBe('hello-plugin');
		expect(componentNames(p.manifest!).skills).toEqual(['/hello-plugin:greet']);
	});

	it('the docs’ component names (plugins/components)', () => {
		expect(skillCommand('my-plugin', 'review')).toBe('/my-plugin:review');
		expect(skillCommand('commit-commands', 'commit')).toBe('/commit-commands:commit');
		expect(agentName('my-plugin', 'security-reviewer')).toBe('my-plugin:security-reviewer');
		expect(agentMention('my-plugin', 'security-reviewer')).toBe(
			'@agent-my-plugin:security-reviewer'
		);
		expect(mcpServerName('my-plugin', 'db')).toBe('plugin:my-plugin:db');
		expect(mcpToolName('my-plugin', 'db', 'query')).toBe('mcp__plugin_my-plugin_db__query');
	});
});

describe('which file decides (plugins/loading#find-where-a-plugin-is-enabled)', () => {
	const id = 'formatter@your-org';
	const base = { installed: [id], catalogs };

	it('a marketplace plugin with no entry at any scope stays off', () => {
		expect(one(base, id)).toMatchObject({ status: 'off', enabledFrom: 'default' });
	});

	it('the files merge per id: project over user, local over project, managed over all', () => {
		const settings = {
			user: enabled({ [id]: false }),
			project: enabled({ [id]: true })
		};
		expect(one({ ...base, settings }, id)).toMatchObject({
			status: 'loads',
			enabledFrom: 'project',
			overridden: [{ source: 'user', value: false }]
		});
		const local = enabled({ [id]: false });
		expect(one({ ...base, settings: { ...settings, local } }, id)).toMatchObject({
			status: 'off',
			enabledFrom: 'local'
		});
		const managed = enabled({ [id]: true });
		expect(one({ ...base, settings: { ...settings, local, managed } }, id).enabledFrom).toBe(
			'managed'
		);
	});

	it('a file that doesn’t mention the id leaves the lower value in effect', () => {
		const settings = {
			user: enabled({ [id]: true }),
			project: enabled({ 'other@your-org': false })
		};
		expect(one({ ...base, settings }, id)).toMatchObject({ status: 'loads', enabledFrom: 'user' });
	});

	it('managed false blocks, whatever the other files say, and blocks the install', () => {
		const settings = { managed: enabled({ [id]: false }), local: enabled({ [id]: true }) };
		expect(one({ ...base, settings }, id).status).toBe('blocked');
		expect(installPlugin(id, 'user', { settings, known: ['your-org'], catalogs })).toEqual({
			ok: false,
			reason: 'blocked'
		});
	});

	it('enabled in project settings but not installed: it doesn’t load', () => {
		const settings = { project: enabled({ [id]: true }) };
		expect(one({ settings, catalogs }, id)).toMatchObject({
			status: 'notInstalled',
			installed: false
		});
	});
});

describe('marketplaces and trust (settings-reference#extraknownmarketplaces)', () => {
	const acme = { source: { source: 'github', repo: 'acme-corp/claude-plugins' } };
	const project = set({
		extraKnownMarketplaces: { 'acme-tools': acme },
		enabledPlugins: { 'formatter@acme-tools': true }
	});

	it('a declared marketplace that isn’t known registers; one that is stays known', () => {
		expect(loadPlugins({ settings: { project } }).marketplaces).toEqual([
			{ name: 'acme-tools', status: 'registers', from: 'project', source: acme.source }
		]);
		expect(
			loadPlugins({ settings: { project }, known: ['acme-tools'] }).marketplaces[0].status
		).toBe('known');
	});

	it('untrusted, the repository’s marketplaces and its true entries don’t count', () => {
		const l = loadPlugins({
			settings: { project },
			trusted: false,
			installed: ['formatter@acme-tools']
		});
		expect(l.marketplaces[0].status).toBe('ignored');
		expect(l.plugins[0]).toMatchObject({
			status: 'off',
			untrusted: [{ source: 'project', value: true }]
		});
		// The same declaration in your user file counts.
		const user = project;
		expect(loadPlugins({ settings: { user }, trusted: false }).marketplaces[0].status).toBe(
			'registers'
		);
	});

	it('the highest file’s entry counts whole', () => {
		const other = { source: { source: 'git', url: 'https://git.example.com/acme.git' } };
		const l = loadPlugins({
			settings: {
				user: set({ extraKnownMarketplaces: { 'acme-tools': acme } }),
				local: set({ extraKnownMarketplaces: { 'acme-tools': other } })
			}
		});
		expect(l.marketplaces).toEqual([
			{ name: 'acme-tools', status: 'registers', from: 'local', source: other.source }
		]);
	});

	it('install needs the marketplace on your machine (declared isn’t enough); it writes the scope’s file with defaultEnabled', () => {
		const input = {
			settings: { project },
			known: ['acme-tools'],
			catalogs: { 'acme-tools': catalogs['your-org'] }
		};
		expect(installPlugin('formatter@acme-tools', 'project', input)).toEqual({
			ok: true,
			file: '.claude/settings.json',
			key: 'formatter@acme-tools',
			value: true
		});
		expect(installPlugin('formatter@acme-tools', 'user', { ...input, known: [] })).toEqual({
			ok: false,
			reason: 'unknownMarketplace'
		});
		const off = { 'acme-tools': { formatter: { name: 'formatter', defaultEnabled: false } } };
		expect(
			installPlugin('formatter@acme-tools', 'local', { ...input, catalogs: off })
		).toMatchObject({ file: '.claude/settings.local.json', value: false });
	});
});

describe('--plugin-dir (plugins/loading#name-conflicts)', () => {
	const id = 'hello@example-marketplace';
	const base: LoadInput = {
		settings: { user: enabled({ [id]: true }) },
		installed: [id],
		catalogs,
		pluginDirs: [{ name: 'hello-plugin', skills: ['greet', 'wave'] }]
	};

	it('replaces the installed plugin of the same manifest name, which still shows as enabled', () => {
		const l = loadPlugins(base);
		expect(l.plugins.map((p) => [p.id, p.status, p.enabled])).toEqual([
			[id, 'replaced', true],
			['hello-plugin@inline', 'loads', true]
		]);
	});

	it('"<name>@inline": false keeps it from loading and shadowing', () => {
		const settings = { ...base.settings, local: enabled({ 'hello-plugin@inline': false }) };
		const l = loadPlugins({ ...base, settings });
		expect(l.plugins.map((p) => p.status)).toEqual(['loads', 'off']);
	});

	it('an id managed settings mention wins over the --plugin-dir copy', () => {
		const settings = { managed: enabled({ 'hello-plugin@example-marketplace': true }) };
		const l = loadPlugins({ ...base, settings, installed: [] });
		expect(l.plugins.find((p) => p.origin === 'inline')).toMatchObject({
			status: 'ignored',
			conflict: 'hello-plugin@example-marketplace'
		});
	});
});
