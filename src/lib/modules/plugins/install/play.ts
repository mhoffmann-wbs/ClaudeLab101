// Everything the lesson shows for one setup, through sim/plugins: a first session in the fresh
// clone (it registers the marketplace the repo declares), then the install in your shell if you ran
// it, then the session the lesson shows.

import { installPlugin, loadPlugins, type LoadInput } from '#lib/sim/plugins/plugins.ts';
import {
	catalog,
	devCopy,
	localSettings,
	MARKETPLACE,
	PLUGIN_ID,
	projectSettings,
	userSettings
} from './examples.ts';

export interface Setup {
	project: string;
	user: string;
	local: string;
	trusted: boolean;
	/** You ran installCommand in your shell after a first session. */
	install: boolean;
	/** Started with --plugin-dir and your working copy. */
	pluginDir: boolean;
}

export const initial: Setup = {
	project: projectSettings,
	user: userSettings,
	local: localSettings,
	trusted: true,
	install: false,
	pluginDir: false
};

export function play(s: Setup) {
	const base: LoadInput = {
		settings: { project: s.project, user: s.user, local: s.local },
		trusted: s.trusted,
		catalogs: { [MARKETPLACE]: catalog }
	};
	const first = loadPlugins(base);
	const known = first.marketplaces
		.filter((m) => m.name === MARKETPLACE && m.status !== 'ignored')
		.map((m) => m.name);
	const install = s.install ? installPlugin(PLUGIN_ID, 'project', { ...base, known }) : undefined;
	const loaded = loadPlugins({
		...base,
		known,
		installed: install?.ok ? [PLUGIN_ID] : [],
		pluginDirs: s.pluginDir ? [devCopy] : []
	});
	// The marketplace as your first session sees it; the plugins as the session after the install.
	return { install, marketplaces: first.marketplaces, plugins: loaded.plugins };
}
