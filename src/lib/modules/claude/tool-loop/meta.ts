import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'The tool loop', de: 'Die Tool-Schleife' },
	summary: {
		en: 'One prompt, many steps: Claude asks for a tool, Claude Code runs it, the result goes back, and Claude decides again, until it answers. And where you step in.',
		de: 'Ein Prompt, viele Schritte: Claude verlangt ein Tool, Claude Code führt es aus, das Ergebnis geht zurück, und Claude entscheidet neu, bis es antwortet. Und wo du eingreifst.'
	},
	docs: [
		{ page: 'how-claude-code-works', anchor: 'the-agentic-loop' },
		{ page: 'how-claude-code-works', anchor: 'tools' },
		{ page: 'how-claude-code-works', anchor: 'interrupt-and-steer' },
		{ page: 'interactive-mode', anchor: 'queue-messages-while-claude-works' }
	],
	related: ['claude/tokens', 'workflows/verify', 'hooks/after-edits'],
	explorer: {}
} satisfies ModuleMetaInput;
