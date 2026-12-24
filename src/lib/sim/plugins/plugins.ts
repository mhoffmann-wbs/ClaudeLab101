// Which plugins a session loads at startup, from which marketplace, which settings file decides
// that, and the names their skills, agents and MCP tools get.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - plugins/loading#find-where-a-plugin-came-from: an id is `<name>@<origin>`; `<name>` is the
//   marketplace entry name, `@inline` marks `--plugin-dir` (on for the session unless the manifest
//   sets `defaultEnabled: false` or a settings file sets `"<name>@inline": false`).
// - plugins/loading#entry-name-and-manifest-name, plugins/manifest-reference#name: `enabledPlugins`
//   uses the entry name, components are namespaced under the manifest name.
// - plugins/loading#find-where-a-plugin-is-enabled, settings-reference#enabledplugins: the files
//   merge key by key; per id the highest file that mentions it decides (managed > `--settings` >
//   local > project > user). A marketplace plugin with no entry anywhere stays off. Managed `false`
//   blocks, and no other file overrides managed. `#disabled-in-user-settings-but-still-loads`: a
//   user `false` under a higher `true` still loads, and `/plugin` names the file that won.
// - plugins/loading#check-which-stage-a-plugin-reached, #plugins-and-marketplaces-that-arent-on-disk-at-session-start:
//   declared (settings) → fetched (`installed_plugins.json`, cache) → loaded. Plugins load at
//   session start from the install records without the network; a declared marketplace that isn't
//   known yet is cloned in the background after the session starts.
// - plugins/loading#enabled-in-project-settings-but-not-installed: a plugin only the project file
//   enables doesn't load until you install it on your machine (`claude plugin install <id> --scope
//   project`).
// - plugins/loading#trust-check-and-component-limits-for-repository-plugins and
//   settings-reference#extraknownmarketplaces: a project-scope plugin loads only after the trust
//   check of project allow rules, and `-p` isn't enough; the repository's `extraKnownMarketplaces`
//   (project and local file) are ignored without a message until you trust the folder. Same-name
//   marketplace entries: the highest file's entry, whole.
// - plugins/install#choose-an-install-scope, #install-from-your-shell, settings-reference#enabledplugins:
//   installing writes the id to the scope's settings file (user by default), with the value of
//   `defaultEnabled`; managed `false` blocks the install.
// - plugins/loading#name-conflicts: same manifest name, different origins: an id managed settings
//   mention wins (the `--plugin-dir` copy is ignored, with a message); otherwise an enabled
//   `--plugin-dir` copy replaces an installed marketplace plugin silently (`claude plugin list`
//   still shows the marketplace row as enabled). `#keep-a-session-only-plugin-from-loading`: a
//   disabled `@inline` doesn't shadow.
// - plugins/components#skills, #agents, #server-names-tool-names-and-reloads: `/<plugin>:<skill>`,
//   `<plugin>:<agent>` (`@agent-<plugin>:<agent>`), server `plugin:<plugin>:<server>`, tools
//   `mcp__plugin_<plugin>_<server>__<tool>`.
//
// Left out: `--add-dir` settings, `@skills-dir` and `@synced` plugins, the background download of
// enabled plugins once a marketplace registers (and `/reload-plugins`), relative-path plugins in a
// local marketplace (they load without an install), dependencies, versions and updates,
// `strictKnownMarketplaces` / `blockedMarketplaces`, the trust gate on a git-tracked local file, the
// MCP approval and monitor limits on project-scope plugins, commands/, subfolders of agents/ and the
// frontmatter `name` of skills. Untrusted, the project file's `false` entries still count here (the
// docs only say what happens to `true`).

import type { Source } from '../permissions/types.ts';
import { levelFile, levels, type Json } from '../settings/resolve.ts';

export { levelFile };

/** What a plugin brings, as far as the lesson needs it. */
export interface Manifest {
	/** The manifest `name`: what components are namespaced under. */
	name: string;
	defaultEnabled?: boolean;
	/** Directory names under `skills/`. */
	skills?: string[];
	/** Agent names (from `agents/<name>.md`). */
	agents?: string[];
	/** MCP servers and their tools. */
	mcpServers?: Record<string, string[]>;
}

/** A marketplace's catalog: entry name → the plugin's manifest. */
export type Catalog = Record<string, Manifest>;

export type MarketplaceStatus =
	| 'known' // in known_marketplaces.json already
	| 'registers' // declared in an honored file: cloned in the background after start
	| 'ignored'; // declared only in the repository's files of an untrusted folder

export interface Marketplace {
	name: string;
	status: MarketplaceStatus;
	/** The settings file whose entry counts (or the only one, when ignored). */
	from?: Source;
	source?: Json;
}

export type PluginStatus =
	| 'loads'
	| 'off' // no entry, or false
	| 'blocked' // managed false
	| 'notInstalled' // enabled, not on this machine
	| 'replaced' // a --plugin-dir copy of the same name loads instead
	| 'ignored'; // a --plugin-dir copy managed settings lock out

export interface Override {
	source: Source;
	value: boolean;
}

export interface Plugin {
	id: string;
	/** The manifest name (components are namespaced under it). */
	name: string;
	origin: 'marketplace' | 'inline';
	status: PluginStatus;
	/** The value that applies, and the file it comes from ('default' when no file mentions it). */
	enabled: boolean;
	enabledFrom: Source | 'default';
	/** Lower files that set a different value and lost. */
	overridden: Override[];
	/** Entries in the repository's files that didn't count because the folder isn't trusted. */
	untrusted: Override[];
	installed: boolean;
	/** The plugin whose place this one takes, or that takes this one's. */
	conflict?: string;
	manifest?: Manifest;
}

export interface LoadInput {
	/** The settings files as JSON text, as for resolveSettings. */
	settings?: Partial<Record<Source, string>>;
	/** Have you trusted the folder? Default true. */
	trusted?: boolean;
	/** Marketplaces Claude Code has fetched before (known_marketplaces.json). */
	known?: string[];
	/** Ids in installed_plugins.json. */
	installed?: string[];
	/** What each marketplace lists. */
	catalogs?: Record<string, Catalog>;
	/** Manifests of the `--plugin-dir` plugins. */
	pluginDirs?: Manifest[];
}

export interface Loaded {
	marketplaces: Marketplace[];
	plugins: Plugin[];
}

type Obj = { [k: string]: Json };
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The settings files that parse, highest precedence first. */
function files(settings: Partial<Record<Source, string>>): { source: Source; obj: Obj }[] {
	const out: { source: Source; obj: Obj }[] = [];
	for (const source of levels) {
		const text = settings[source];
		if (!text?.trim()) continue;
		try {
			const obj = JSON.parse(text);
			if (isObj(obj)) out.push({ source, obj });
		} catch {
			// A broken settings file applies nothing (settings#fix-a-broken-settings-file).
		}
	}
	return out;
}

const repoFile = (s: Source) => s === 'project' || s === 'local';

/** Split `name@marketplace`. */
export function parseId(id: string): { name: string; marketplace: string } {
	const at = id.lastIndexOf('@');
	return at < 0
		? { name: id, marketplace: '' }
		: { name: id.slice(0, at), marketplace: id.slice(at + 1) };
}

interface Entry {
	source: Source;
	value: boolean;
}

/** Every `enabledPlugins` entry per id, highest file first. */
function entries(fs: { source: Source; obj: Obj }[]): Map<string, Entry[]> {
	const byId = new Map<string, Entry[]>();
	for (const { source, obj } of fs) {
		if (!isObj(obj.enabledPlugins)) continue;
		for (const [id, value] of Object.entries(obj.enabledPlugins))
			if (typeof value === 'boolean') byId.set(id, [...(byId.get(id) ?? []), { source, value }]);
	}
	return byId;
}

/**
 * The value that applies for one id: the highest file that mentions it, managed first. Untrusted,
 * a `true` from the repository's files doesn't count.
 */
export function resolveEnabled(
	list: Entry[],
	trusted: boolean,
	fallback: boolean
): Pick<Plugin, 'enabled' | 'enabledFrom' | 'overridden' | 'untrusted'> {
	const untrusted = trusted ? [] : list.filter((e) => repoFile(e.source) && e.value);
	const counting = list.filter((e) => !untrusted.includes(e));
	const [top, ...rest] = counting;
	if (!top) return { enabled: fallback, enabledFrom: 'default', overridden: [], untrusted };
	return {
		enabled: top.value,
		enabledFrom: top.source,
		overridden: rest.filter((e) => e.value !== top.value),
		untrusted
	};
}

/** The marketplaces the settings declare, with what happens to each at startup. */
function marketplaces(
	fs: { source: Source; obj: Obj }[],
	trusted: boolean,
	known: string[]
): Marketplace[] {
	const out = new Map<string, Marketplace>();
	for (const name of known) out.set(name, { name, status: 'known' });
	// Lowest first, so a higher file's entry replaces a lower one whole.
	for (const { source, obj } of [...fs].reverse()) {
		const decl = obj.extraKnownMarketplaces ?? obj.additionalMarketplaces;
		if (!isObj(decl)) continue;
		for (const [name, entry] of Object.entries(decl)) {
			if (!isObj(entry)) continue;
			const prev = out.get(name);
			if (!trusted && repoFile(source)) {
				if (!prev) out.set(name, { name, status: 'ignored', from: source, source: entry.source });
				continue;
			}
			out.set(name, {
				name,
				status: prev?.status === 'known' ? 'known' : 'registers',
				from: source,
				source: entry.source
			});
		}
	}
	return [...out.values()];
}

/** Load the plugins of a session at startup. Pure: no file system, no network. */
export function loadPlugins(input: LoadInput): Loaded {
	const trusted = input.trusted ?? true;
	const fs = files(input.settings ?? {});
	const byId = entries(fs);
	const installed = new Set(input.installed ?? []);
	const catalogs = input.catalogs ?? {};
	const plugins: Plugin[] = [];

	const ids = new Set([...byId.keys(), ...installed]);
	for (const id of ids) {
		const { name, marketplace } = parseId(id);
		if (marketplace === 'inline') continue;
		const manifest = catalogs[marketplace]?.[name];
		const list = byId.get(id) ?? [];
		const r = resolveEnabled(list, trusted, false);
		const managed = list.find((e) => e.source === 'managed');
		const isInstalled = installed.has(id);
		const status: PluginStatus =
			managed?.value === false
				? 'blocked'
				: !r.enabled
					? 'off'
					: isInstalled
						? 'loads'
						: 'notInstalled';
		plugins.push({
			id,
			name: manifest?.name ?? name,
			origin: 'marketplace',
			status,
			...r,
			installed: isInstalled,
			manifest
		});
	}

	for (const manifest of input.pluginDirs ?? []) {
		const id = `${manifest.name}@inline`;
		const r = resolveEnabled(byId.get(id) ?? [], trusted, manifest.defaultEnabled ?? true);
		const plugin: Plugin = {
			id,
			name: manifest.name,
			origin: 'inline',
			status: r.enabled ? 'loads' : 'off',
			...r,
			installed: false,
			manifest
		};
		if (r.enabled) {
			const same = plugins.filter((p) => p.name === manifest.name && p.origin === 'marketplace');
			// Managed settings lock the id's name part, whatever the plugin's manifest says.
			const locked = [...byId].find(
				([other, list]) =>
					parseId(other).name === manifest.name &&
					parseId(other).marketplace !== 'inline' &&
					list.some((e) => e.source === 'managed')
			);
			if (locked) {
				plugin.status = 'ignored';
				plugin.conflict = locked[0];
			} else
				for (const p of same)
					if (p.status === 'loads') {
						p.status = 'replaced';
						p.conflict = id;
						plugin.conflict = p.id;
					}
		}
		plugins.push(plugin);
	}

	return { marketplaces: marketplaces(fs, trusted, input.known ?? []), plugins };
}

export type InstallScope = 'user' | 'project' | 'local';

export type InstallResult =
	| { ok: true; file: string; key: string; value: boolean }
	| { ok: false; reason: 'unknownMarketplace' | 'unknownPlugin' | 'blocked' };

/**
 * `claude plugin install <id> --scope <scope>`: the marketplace must be on your machine already
 * (plugins/loading#enabled-in-project-settings-but-not-installed: add it first; a declared one
 * registers only once a session has started), managed `false` blocks it, and the id goes into the scope's settings file with
 * the plugin's `defaultEnabled`.
 */
export function installPlugin(id: string, scope: InstallScope, input: LoadInput): InstallResult {
	const { name, marketplace } = parseId(id);
	const l = loadPlugins(input);
	const m = l.marketplaces.find((x) => x.name === marketplace);
	if (m?.status !== 'known') return { ok: false, reason: 'unknownMarketplace' };
	const manifest = input.catalogs?.[marketplace]?.[name];
	if (!manifest) return { ok: false, reason: 'unknownPlugin' };
	if (l.plugins.find((p) => p.id === id)?.status === 'blocked')
		return { ok: false, reason: 'blocked' };
	return { ok: true, file: levelFile[scope], key: id, value: manifest.defaultEnabled ?? true };
}

/** The names a loaded plugin's components get (plugins/components). */
export const skillCommand = (plugin: string, skill: string) => `/${plugin}:${skill}`;
export const agentName = (plugin: string, agent: string) => `${plugin}:${agent}`;
export const agentMention = (plugin: string, agent: string) => `@agent-${plugin}:${agent}`;
export const mcpServerName = (plugin: string, server: string) => `plugin:${plugin}:${server}`;
export const mcpToolName = (plugin: string, server: string, tool: string) =>
	`mcp__plugin_${plugin}_${server}__${tool}`;

/** Every name a manifest's components get. */
export function componentNames(m: Manifest) {
	return {
		skills: (m.skills ?? []).map((s) => skillCommand(m.name, s)),
		agents: (m.agents ?? []).map((a) => agentName(m.name, a)),
		mcpServers: Object.keys(m.mcpServers ?? {}).map((s) => mcpServerName(m.name, s)),
		mcpTools: Object.entries(m.mcpServers ?? {}).flatMap(([s, tools]) =>
			tools.map((t) => mcpToolName(m.name, s, t))
		)
	};
}
