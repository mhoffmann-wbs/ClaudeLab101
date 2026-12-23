import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Write your own subagent', de: 'Einen eigenen Subagenten schreiben' },
	summary: {
		en: 'A Markdown file in .claude/agents/: which file wins, and which tools, mode and model the subagent really gets.',
		de: 'Eine Markdown-Datei in .claude/agents/: welche Datei gewinnt und welche Tools, welchen Modus und welches Modell der Subagent wirklich bekommt.'
	},
	docs: [
		{ page: 'sub-agents', anchor: 'write-subagent-files' },
		{ page: 'sub-agents', anchor: 'supported-frontmatter-fields' },
		{ page: 'sub-agents', anchor: 'choose-the-subagent-scope' },
		{ page: 'sub-agents', anchor: 'restrict-which-tools-a-subagent-can-use' },
		{ page: 'sub-agents', anchor: 'permission-modes' },
		{ page: 'sub-agents', anchor: 'invoke-subagents-explicitly' }
	],
	related: ['subagents/delegate', 'permissions/modes']
} satisfies ModuleMetaInput;
