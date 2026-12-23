import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'Review, undo, commit', de: 'Prüfen, zurücknehmen, committen' },
	summary: {
		en: 'Read the diff, let a fresh agent review it, know what each undo reaches, and commit.',
		de: 'Lies den Diff, lass einen frischen Agenten ihn prüfen, wisse, was jedes Zurücknehmen erreicht, und committe.'
	},
	docs: [
		{ page: 'interactive-mode', anchor: 'review-changes-with-%2Fdiff' },
		{ page: 'code-review-local' },
		{ page: 'checkpointing', anchor: 'not-a-replacement-for-version-control' },
		{ page: 'commands' }
	],
	related: ['first-session/resume', 'workflows/verify']
} satisfies ModuleMetaInput;
