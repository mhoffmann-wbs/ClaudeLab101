import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Give Claude a check', de: 'Gib Claude eine Prüfung' },
	summary: {
		en: 'Tests first, then the fix, then the tests again: a check Claude can run tells it whether the work is really done.',
		de: 'Erst der Test, dann die Reparatur, dann wieder der Test: Eine Prüfung, die Claude ausführen kann, sagt ihm, ob die Arbeit wirklich fertig ist.'
	},
	docs: [
		{ page: 'best-practices', anchor: 'give-claude-a-check-to-run' },
		{ page: 'common-workflows', anchor: 'work-with-tests' },
		{ page: 'goal' },
		{ page: 'best-practices', anchor: 'enforce-the-check-with-a-stop-hook' }
	],
	related: ['hooks/after-edits', 'workflows/plan-mode']
} satisfies ModuleMetaInput;
