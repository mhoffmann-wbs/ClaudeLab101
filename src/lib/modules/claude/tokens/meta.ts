import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Tokens and the prompt cache', de: 'Tokens und der Prompt-Cache' },
	summary: {
		en: 'Every request sends your whole context again. What the cache saves, what each kind of token costs, and which actions start the cache over.',
		de: 'Jede Anfrage schickt deinen ganzen Kontext noch einmal. Was der Cache spart, was jede Art von Token kostet und welche Aktionen den Cache neu beginnen lassen.'
	},
	docs: [
		{ page: 'prompt-caching', anchor: 'how-the-cache-is-organized' },
		{ page: 'prompt-caching', anchor: 'actions-that-invalidate-the-cache' },
		{ page: 'prompt-caching', anchor: 'cache-lifetime' },
		{ page: 'costs', anchor: 'using-the-%2Fusage-command' },
		{ page: 'costs', anchor: 'why-usage-climbs-in-a-long-session' },
		{ page: 'costs', anchor: 'reduce-token-usage' }
	],
	related: ['memory/context', 'claude/models', 'subagents/delegate']
} satisfies ModuleMetaInput;
