import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: { en: 'Settings files', de: 'Einstellungsdateien' },
	summary: {
		en: 'Five levels of settings: which file wins a single value, how permission lists merge, and what a file can’t set.',
		de: 'Fünf Ebenen von Einstellungen: welche Datei bei einem einzelnen Wert gewinnt, wie Berechtigungslisten zusammenkommen und was eine Datei nicht setzen kann.'
	},
	docs: [
		{ page: 'settings', anchor: 'settings-files-and-who-they-affect' },
		{ page: 'settings', anchor: 'settings-precedence' },
		{ page: 'settings', anchor: 'lists-merge-instead-of-overriding' },
		{ page: 'permissions', anchor: 'settings-precedence' },
		{ page: 'settings', anchor: 'a-value-you-set-is-ignored' }
	],
	related: ['permissions/allow-deny', 'permissions/modes'],
	lab: { preset: 'cliDenyOverLocalAllow' }
} satisfies ModuleMetaInput;
