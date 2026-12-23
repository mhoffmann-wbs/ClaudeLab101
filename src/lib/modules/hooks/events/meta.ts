import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Hook events and matchers', de: 'Hook-Events und Matcher' },
	summary: {
		en: 'Hooks run your commands at fixed points of a session. The event, the matcher and if decide which ones run.',
		de: 'Hooks führen deine Befehle an festen Punkten einer Sitzung aus. Event, Matcher und if entscheiden, welche laufen.'
	},
	docs: [
		{ page: 'hooks-guide', anchor: 'set-up-your-first-hook' },
		{ page: 'hooks', anchor: 'hook-lifecycle' },
		{ page: 'hooks', anchor: 'matcher-patterns' },
		{ page: 'hooks-guide', anchor: 'filter-by-tool-name-and-arguments-with-the-if-field' },
		{ page: 'hooks', anchor: 'hook-locations' }
	],
	related: ['permissions/allow-deny', 'permissions/settings-files']
} satisfies ModuleMetaInput;
