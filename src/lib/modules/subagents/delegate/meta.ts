import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Hand work to a subagent', de: 'Arbeit an einen Subagenten abgeben' },
	summary: {
		en: 'A subagent searches in its own context window and sends back a report: what it starts with, and what reaches your conversation.',
		de: 'Ein Subagent sucht in seinem eigenen Kontextfenster und schickt einen Bericht zurück: womit er startet und was in deiner Unterhaltung ankommt.'
	},
	docs: [
		{ page: 'sub-agents', anchor: 'isolate-high-volume-operations' },
		{ page: 'sub-agents', anchor: 'what-loads-at-startup' },
		{ page: 'sub-agents', anchor: 'built-in-subagents' },
		{ page: 'sub-agents', anchor: 'run-subagents-in-foreground-or-background' }
	],
	related: ['memory/context', 'workflows/review'],
	explorer: {}
} satisfies ModuleMetaInput;
