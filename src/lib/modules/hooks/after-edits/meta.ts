import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'Hooks after edits and at the end', de: 'Hooks nach Änderungen und am Ende' },
	summary: {
		en: 'Run the tests after every edit and before Claude stops, so a failure comes back to Claude instead of to you.',
		de: 'Lass die Tests nach jeder Änderung und vor Claudes Ende laufen, damit ein Fehler bei Claude landet statt bei dir.'
	},
	docs: [
		{ page: 'hooks-guide', anchor: 'auto-format-code-after-edits' },
		{ page: 'hooks', anchor: 'posttooluse-decision-control' },
		{ page: 'hooks', anchor: 'stop-decision-control' },
		{ page: 'hooks', anchor: 'stop' }
	],
	related: ['hooks/exit-codes', 'memory/context'],
	explorer: {}
} satisfies ModuleMetaInput;
