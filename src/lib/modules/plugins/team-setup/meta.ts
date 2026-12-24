import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Share a setup with your team', de: 'Ein Setup mit dem Team teilen' },
	summary: {
		en: 'Which Claude Code files a commit takes to your teammates, which stay yours, and what each one does in a fresh clone.',
		de: 'Welche Claude-Code-Dateien ein Commit zu deinem Team bringt, welche deine bleiben und was jede in einem frischen Klon tut.'
	},
	docs: [
		{ page: 'claude-directory', anchor: 'file-reference' },
		{ page: 'claude-directory', anchor: 'what’s-not-shown' },
		{ page: 'settings', anchor: 'share-settings-with-your-team' },
		{ page: 'settings', anchor: 'keep-personal-settings-out-of-a-repository' },
		{ page: 'permissions', anchor: 'when-your-local-settings-file-needs-trust' },
		{ page: 'memory', anchor: 'choose-where-to-put-claude-md-files' },
		{ page: 'mcp', anchor: 'project-scope' }
	],
	related: ['plugins/install', 'permissions/settings-files', 'memory/claude-md']
} satisfies ModuleMetaInput;
