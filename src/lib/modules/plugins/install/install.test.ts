// Pins what plugins/install claims, through sim/plugins (play.ts), and that examples.ts describes
// the starter's plugins/ folder.

import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { componentNames } from '#lib/sim/plugins/plugins.ts';
import {
	catalog,
	installCommand,
	MARKETPLACE,
	PLUGIN_ID,
	terminalPrompt,
	terminalStart,
	tries
} from './examples.ts';
import { initial, play, type Setup } from './play.ts';

const base: Setup = initial;
const plugin = (s: Setup, id = PLUGIN_ID) => play(s).plugins.find((p) => p.id === id)!;
const installed: Setup = { ...base, install: true };

describe('plugins/install', () => {
	it('a fresh clone: the marketplace registers, the plugin the project enables isn’t installed', () => {
		const r = play(base);
		expect(r.marketplaces).toMatchObject([
			{ name: MARKETPLACE, status: 'registers', from: 'project' }
		]);
		expect(plugin(base)).toMatchObject({
			status: 'notInstalled',
			enabled: true,
			enabledFrom: 'project'
		});
	});

	it('after the install it loads, with its skill and agent under the plugin’s name', () => {
		const r = play(installed);
		expect(r.install).toEqual({
			ok: true,
			file: '.claude/settings.json',
			key: PLUGIN_ID,
			value: true
		});
		const p = plugin(installed);
		expect(p.status).toBe('loads');
		expect(componentNames(p.manifest!)).toMatchObject({
			skills: ['/cabin-tools:seat-map'],
			agents: ['cabin-tools:berth-checker']
		});
	});

	it('try 1: false in your user file loses to the project’s true; false in your local file wins', () => {
		expect(plugin({ ...installed, user: tries.userOff })).toMatchObject({
			status: 'loads',
			enabledFrom: 'project',
			overridden: [{ source: 'user', value: false }]
		});
		expect(plugin({ ...installed, user: tries.userOff, local: tries.localOff })).toMatchObject({
			status: 'off',
			enabledFrom: 'local'
		});
	});

	it('try 2: untrusted, the marketplace is ignored, the install finds no marketplace, the plugin stays off', () => {
		const s = { ...installed, trusted: false };
		const r = play(s);
		expect(r.marketplaces[0].status).toBe('ignored');
		expect(r.install).toEqual({ ok: false, reason: 'unknownMarketplace' });
		expect(plugin(s)).toMatchObject({
			status: 'off',
			untrusted: [{ source: 'project', value: true }]
		});
	});

	it('try 3: --plugin-dir replaces the installed copy; "@inline": false hands the name back', () => {
		const s = { ...installed, pluginDir: true };
		expect(plugin(s)).toMatchObject({ status: 'replaced', enabled: true });
		const inline = plugin(s, 'cabin-tools@inline');
		expect(inline.status).toBe('loads');
		expect(componentNames(inline.manifest!).skills).toEqual([
			'/cabin-tools:seat-map',
			'/cabin-tools:berths'
		]);
		const off = { ...s, local: tries.inlineOff };
		expect(plugin(off).status).toBe('loads');
		expect(plugin(off, 'cabin-tools@inline').status).toBe('off');
	});
});

describe('plugins/install starter and terminal task', () => {
	const root = resolve(import.meta.dirname, '../../../../../starter/sleeper/plugins');

	it('examples.ts lists the starter marketplace’s plugins, skills and agents', () => {
		const market = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8'));
		expect(market.name).toBe(MARKETPLACE);
		expect(market.plugins.map((p: { name: string }) => p.name)).toEqual(Object.keys(catalog));
		for (const entry of market.plugins as { name: string; source: string }[]) {
			const dir = join(root, entry.source);
			const manifest = JSON.parse(readFileSync(join(dir, '.claude-plugin/plugin.json'), 'utf8'));
			const want = catalog[entry.name];
			expect(manifest.name).toBe(want.name);
			expect(readdirSync(join(dir, 'skills')).sort()).toEqual([...(want.skills ?? [])].sort());
			const agents = readdirSync(join(dir, 'agents')).map((f) => f.replace(/\.md$/, ''));
			expect(agents.sort()).toEqual([...(want.agents ?? [])].sort());
		}
	});

	it('the content runs the commands examples.ts names', () => {
		for (const lang of ['en', 'de']) {
			const text = readFileSync(`${import.meta.dirname}/content.${lang}.md`, 'utf8');
			expect(text).toContain(`start="${terminalStart}"`);
			expect(text).toContain('prompt={terminalPrompt}');
			expect(text).toContain(installCommand);
		}
		expect(terminalPrompt).toBe('/cabin-tools:seat-map 4');
	});
});
