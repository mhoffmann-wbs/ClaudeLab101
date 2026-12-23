import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Write a skill', de: 'Einen Skill schreiben' },
	summary: {
		en: 'A SKILL.md in .claude/skills/: what Claude sees before you type, who can invoke it, the text it receives, and what a compaction keeps.',
		de: 'Eine SKILL.md in .claude/skills/: was Claude sieht, bevor du tippst, wer ihn aufrufen kann, welchen Text Claude bekommt und was eine Kompaktierung behält.'
	},
	docs: [
		{ page: 'skills', anchor: 'create-your-first-skill' },
		{ page: 'skills', anchor: 'frontmatter-reference' },
		{ page: 'skills', anchor: 'control-who-invokes-a-skill' },
		{ page: 'skills', anchor: 'pass-arguments-to-skills' },
		{ page: 'skills', anchor: 'inject-dynamic-context' },
		{ page: 'skills', anchor: 'skill-content-lifecycle' }
	],
	related: ['skills/commands', 'subagents/custom', 'memory/context']
} satisfies ModuleMetaInput;
