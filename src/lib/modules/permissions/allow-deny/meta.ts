import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Allow, ask, deny', de: 'Allow, Ask, Deny' },
	summary: {
		en: 'Three lists of rules decide which tool calls run, which ask you first, and which are refused.',
		de: 'Drei Regellisten entscheiden, welche Tool-Aufrufe laufen, welche erst fragen und welche abgelehnt werden.'
	},
	docs: [
		{ page: 'permissions', anchor: 'manage-permissions' },
		{ page: 'permissions', anchor: 'wildcard-patterns' },
		{ page: 'permissions', anchor: 'compound-commands' },
		{ page: 'permission-modes' }
	],
	lab: { preset: 'localAllowUnderDeny' }
} satisfies ModuleMetaInput;
