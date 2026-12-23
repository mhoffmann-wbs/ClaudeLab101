import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'CLAUDE.md files', de: 'CLAUDE.md-Dateien' },
	summary: {
		en: 'Which instruction files Claude Code loads at launch, which once Claude touches a folder, and who else gets them.',
		de: 'Welche Anweisungsdateien Claude Code beim Start lädt, welche erst, wenn Claude einen Ordner berührt, und wer sie sonst noch bekommt.'
	},
	docs: [
		{ page: 'memory', anchor: 'choose-where-to-put-claude-md-files' },
		{ page: 'memory', anchor: 'how-claude-md-files-load' },
		{ page: 'memory', anchor: 'write-effective-instructions' },
		{ page: 'memory', anchor: 'view-and-edit-with-/memory' }
	],
	related: ['permissions/settings-files'],
	lab: {}
} satisfies ModuleMetaInput;
