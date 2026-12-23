import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Explore, plan, code, commit', de: 'Erkunden, planen, coden, committen' },
	summary: {
		en: 'Let Claude read and plan in plan mode, approve the plan, and see what each approve option lets through.',
		de: 'Lass Claude im Plan-Modus lesen und planen, gib den Plan frei und sieh, was jede Freigabe durchlässt.'
	},
	docs: [
		{ page: 'common-workflows', anchor: 'plan-before-editing' },
		{ page: 'permission-modes', anchor: 'analyze-before-you-edit-with-plan-mode' },
		{ page: 'permission-modes', anchor: 'review-and-approve-a-plan' },
		{ page: 'best-practices', anchor: 'write-a-specific-prompt' }
	],
	related: ['permissions/modes', 'permissions/allow-deny']
} satisfies ModuleMetaInput;
