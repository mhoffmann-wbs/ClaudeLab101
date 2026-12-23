import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Imports and rules', de: 'Importe und Regeln' },
	summary: {
		en: 'Pull other files into CLAUDE.md with @, and split instructions into rules that load only for the files they are about.',
		de: 'Mit @ weitere Dateien in CLAUDE.md holen und Anweisungen in Regeln aufteilen, die nur für ihre Dateien laden.'
	},
	docs: [
		{ page: 'memory', anchor: 'import-additional-files' },
		{ page: 'memory', anchor: 'organize-rules-with-claude/rules/' },
		{ page: 'memory', anchor: 'path-specific-rules' },
		{ page: 'memory', anchor: 'user-level-rules' }
	],
	related: ['memory/claude-md'],
	lab: {}
} satisfies ModuleMetaInput;
