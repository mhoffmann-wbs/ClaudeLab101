import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Claude in GitHub Actions', de: 'Claude in GitHub Actions' },
	summary: {
		en: 'The @claude workflow: which comments start a run, who may trigger one, interactive and automation mode, and why CI might skip Claude’s commits.',
		de: 'Der @claude-Workflow: welche Kommentare einen Lauf starten, wer ihn auslösen darf, interaktiver und Automatisierungsmodus und warum CI Claudes Commits auslassen kann.'
	},
	docs: [
		{ page: 'github-actions', anchor: 'respond-to-@claude-mentions' },
		{ page: 'github-actions', anchor: 'interactive-and-automation-modes' },
		{ page: 'github-actions', anchor: 'who-can-trigger-runs' },
		{ page: 'github-actions', anchor: 'claude-not-responding-to-@claude-commands' },
		{ page: 'github-actions', anchor: 'ci-not-running-on-claude’s-commits' },
		{ page: 'github-actions', anchor: 'action-parameters' }
	],
	related: ['automation/headless', 'skills/skill-md', 'workflows/review']
} satisfies ModuleMetaInput;
