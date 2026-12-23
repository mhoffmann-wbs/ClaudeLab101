import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Exit codes and JSON output', de: 'Exit-Codes und JSON-Ausgabe' },
	summary: {
		en: 'What a hook’s exit code and output do to a tool call, and why deny and ask rules still hold.',
		de: 'Was Exit-Code und Ausgabe eines Hooks mit einem Tool-Aufruf machen und warum Deny- und Ask-Regeln trotzdem gelten.'
	},
	docs: [
		{ page: 'hooks', anchor: 'exit-code-output' },
		{ page: 'hooks', anchor: 'exit-code-2-behavior-per-event' },
		{ page: 'hooks', anchor: 'pretooluse-decision-control' },
		{ page: 'permissions', anchor: 'precedence-among-rules-hooks-and-mods' }
	],
	related: ['hooks/events', 'permissions/allow-deny'],
	lab: { preset: 'hookBlocksPush' }
} satisfies ModuleMetaInput;
