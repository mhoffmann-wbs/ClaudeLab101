import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Answer a prompt', de: 'Auf eine Nachfrage antworten' },
	summary: {
		en: 'Yes, don’t ask again, No with a reason, or Esc: what each answer does, and the rule it saves.',
		de: 'Yes, don’t ask again, No mit Begründung oder Esc: was jede Antwort bewirkt und welche Regel sie speichert.'
	},
	docs: [
		{ page: 'permissions', anchor: 'permission-system' },
		{ page: 'permissions', anchor: 'add-a-comment-when-you-answer-a-permission-prompt' },
		{ page: 'permissions', anchor: 'compound-commands' },
		{ page: 'permission-modes', anchor: 'switch-permission-modes' },
		{ page: 'settings', anchor: 'permission-rules-combine-differently-than-you-expected' }
	],
	related: ['first-session/start', 'permissions/allow-deny', 'permissions/settings-files']
} satisfies ModuleMetaInput;
