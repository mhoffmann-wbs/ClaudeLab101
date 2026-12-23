import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'The context window', de: 'Das Kontextfenster' },
	summary: {
		en: 'What fills the context window, what /compact keeps, and when Claude Code compacts on its own.',
		de: 'Was das Kontextfenster füllt, was /compact behält und wann Claude Code von selbst komprimiert.'
	},
	docs: [
		{ page: 'context-window', anchor: 'what-the-timeline-shows' },
		{ page: 'context-window', anchor: 'what-survives-compaction' },
		{ page: 'context-window', anchor: 'when-your-context-fills-up' },
		{ page: 'model-config', anchor: 'set-the-auto-compact-window' },
		{ page: 'model-config', anchor: 'compaction-near-400k-on-a-1m-model' }
	],
	related: ['memory/claude-md', 'memory/imports-rules']
} satisfies ModuleMetaInput;
