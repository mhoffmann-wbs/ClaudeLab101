import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Permission modes', de: 'Berechtigungsmodi' },
	summary: {
		en: 'The mode decides every call that no rule covers: ask you, approve it, or refuse it.',
		de: 'Der Modus entscheidet jeden Aufruf, den keine Regel abdeckt: dich fragen, freigeben oder ablehnen.'
	},
	docs: [
		{ page: 'permission-modes', anchor: 'available-modes' },
		{ page: 'permission-modes', anchor: 'switch-permission-modes' },
		{ page: 'permission-modes', anchor: 'actions-no-mode-auto-approves' },
		{ page: 'permission-modes', anchor: 'protected-paths' }
	],
	related: ['permissions/allow-deny'],
	lab: { preset: 'acceptEdits' }
} satisfies ModuleMetaInput;
