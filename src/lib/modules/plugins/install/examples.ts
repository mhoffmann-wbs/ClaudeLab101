// plugins/install: the team's `.claude/settings.json` names the `nighttrain-tools` marketplace and
// turns on its `cabin-tools` plugin; your user and local files, trust, the install on your machine
// and a `--plugin-dir` copy decide what loads. install.test.ts pins what the text claims through
// sim/plugins (play.ts), and that the manifests here match the starter's plugins/ folder.
// Docs: plugins/install#choose-an-install-scope, plugins/loading (cited in sim/plugins).

import type { Catalog, Manifest } from '#lib/sim/plugins/plugins.ts';

export const MARKETPLACE = 'nighttrain-tools';
export const PLUGIN_ID = 'cabin-tools@nighttrain-tools';

export const projectSettings = String.raw`{
  "extraKnownMarketplaces": {
    "nighttrain-tools": {
      "source": { "source": "github", "repo": "nighttrain/claude-plugins" }
    }
  },
  "enabledPlugins": {
    "cabin-tools@nighttrain-tools": true
  }
}
`;

export const userSettings = String.raw`{
  "enabledPlugins": {}
}
`;

export const localSettings = String.raw`{
  "enabledPlugins": {}
}
`;

/** What the marketplace lists (the starter's plugins/ folder). */
export const catalog: Catalog = {
	'cabin-tools': { name: 'cabin-tools', skills: ['seat-map'], agents: ['berth-checker'] }
};

/** Your working copy, loaded with `--plugin-dir`: a second skill in progress. */
export const devCopy: Manifest = {
	name: 'cabin-tools',
	skills: ['seat-map', 'berths'],
	agents: ['berth-checker']
};

export const installCommand = `claude plugin install ${PLUGIN_ID} --scope project`;
export const pluginDirFlag = '--plugin-dir ./cabin-tools';

/** The TryThis edits. */
export const tries = {
	userOff: userSettings.replace('{}', `{ "${PLUGIN_ID}": false }`),
	localOff: localSettings.replace('{}', `{ "${PLUGIN_ID}": false }`),
	inlineOff: localSettings.replace('{}', `{ "cabin-tools@inline": false }`)
};

/** The terminal task: add the starter's copy of the marketplace, install at local scope. */
export const terminalStart =
	'claude plugin marketplace add ./plugins && claude plugin install cabin-tools@nighttrain-tools --scope local && claude --permission-mode default';
export const terminalPrompt = '/cabin-tools:seat-map 4';
