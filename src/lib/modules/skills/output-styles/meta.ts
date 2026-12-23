import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'Output styles', de: 'Ausgabestile' },
	summary: {
		en: 'One file that sets how Claude answers for a whole session: how you pick it, what it does to the system prompt, and where it sits in the context.',
		de: 'Eine Datei, die festlegt, wie Claude eine ganze Sitzung lang antwortet: wie du sie wählst, was sie mit dem System-Prompt macht und wo sie im Kontext steht.'
	},
	docs: [
		{ page: 'output-styles', anchor: 'built-in-output-styles' },
		{ page: 'output-styles', anchor: 'change-your-output-style' },
		{ page: 'output-styles', anchor: 'create-a-custom-output-style' },
		{ page: 'output-styles', anchor: 'frontmatter' },
		{ page: 'output-styles', anchor: 'choose-between-an-output-style-and-other-features' },
		{ page: 'output-styles', anchor: 'how-output-styles-work' },
		{ page: 'prompt-caching', anchor: 'changing-output-style' }
	],
	related: ['skills/skill-md', 'memory/claude-md', 'memory/context']
} satisfies ModuleMetaInput;
