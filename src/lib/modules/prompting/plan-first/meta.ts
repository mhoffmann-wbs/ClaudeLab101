import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Plan first, then steer', de: 'Erst planen, dann lenken' },
	summary: {
		en: 'Claude takes a turn only you know is wrong. Fix it with another message, /rewind or /clear, or catch it in a plan before any code exists.',
		de: 'Claude biegt falsch ab, und nur du weißt es. Korrigier es mit einer Nachricht, /rewind oder /clear, oder fang es in einem Plan ab, bevor es Code gibt.'
	},
	docs: [
		{ page: 'best-practices', anchor: 'steer-the-session' },
		{ page: 'best-practices', anchor: 'brainstorm-with-claude-first' },
		{ page: 'checkpointing', anchor: 'rewind-and-summarize' },
		{ page: 'permission-modes', anchor: 'analyze-before-you-edit-with-plan-mode' }
	],
	related: ['workflows/plan-mode', 'first-session/resume', 'prompting/specific']
} satisfies ModuleMetaInput;
