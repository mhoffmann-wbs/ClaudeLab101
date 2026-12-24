import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Install a plugin', de: 'Ein Plugin installieren' },
	summary: {
		en: 'A marketplace the repo names, enabledPlugins across your files and the team’s, the install on your machine, and the names a plugin’s skills get.',
		de: 'Ein Marketplace, den das Repo nennt, enabledPlugins über deine Dateien und die des Teams, die Installation auf deinem Rechner und die Namen der Skills eines Plugins.'
	},
	docs: [
		{ page: 'plugins/install', anchor: 'choose-an-install-scope' },
		{ page: 'plugins/loading', anchor: 'find-where-a-plugin-is-enabled' },
		{ page: 'plugins/loading', anchor: 'enabled-in-project-settings-but-not-installed' },
		{ page: 'plugins/loading', anchor: 'trust-check-and-component-limits-for-repository-plugins' },
		{ page: 'plugins/loading', anchor: 'name-conflicts' },
		{ page: 'plugins/components', anchor: 'skills' },
		{ page: 'settings-reference', anchor: 'extraknownmarketplaces' }
	],
	related: ['permissions/settings-files', 'skills/skill-md', 'mcp/servers']
} satisfies ModuleMetaInput;
