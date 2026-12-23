import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'File paths in rules', de: 'Dateipfade in Regeln' },
	summary: {
		en: 'Read and Edit rules use gitignore patterns: where a pattern starts, how deep it reaches, and what a Read deny rule covers.',
		de: 'Read- und Edit-Regeln nutzen gitignore-Muster: wo ein Muster ansetzt, wie tief es reicht und was eine Read-Deny-Regel abdeckt.'
	},
	docs: [
		{ page: 'permissions', anchor: 'how-path-patterns-match' },
		{ page: 'permissions', anchor: 'how-deep-a-pattern-matches' },
		{ page: 'permissions', anchor: 'what-read-and-edit-rules-cover' },
		{ page: 'permissions', anchor: 'working-directories' }
	],
	related: ['permissions/allow-deny', 'permissions/modes']
} satisfies ModuleMetaInput;
