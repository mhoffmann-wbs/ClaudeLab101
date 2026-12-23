import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Start a session', de: 'Eine Sitzung starten' },
	summary: {
		en: 'Start claude in the repo, read the tool calls it makes, and see which run and which ask you.',
		de: 'claude im Repo starten, seine Tool-Aufrufe lesen und sehen, welche laufen und welche dich fragen.'
	},
	docs: [
		{ page: 'quickstart', anchor: 'step-2-start-your-first-session' },
		{ page: 'how-claude-code-works', anchor: 'the-agentic-loop' },
		{ page: 'permissions', anchor: 'permission-system' },
		{ page: 'permissions', anchor: 'read-only-commands' },
		{ page: 'permission-modes', anchor: 'which-mode-a-session-starts-in' }
	],
	related: ['permissions/modes', 'permissions/paths'],
	lab: { preset: 'untrusted' }
} satisfies ModuleMetaInput;
