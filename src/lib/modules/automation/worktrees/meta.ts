import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'Parallel sessions in worktrees', de: 'Parallele Sitzungen in Worktrees' },
	summary: {
		en: 'claude --worktree: where the worktree goes and what it starts from, which gitignored files .worktreeinclude copies in, which calls the isolation checks refuse, and what exit does with it.',
		de: 'claude --worktree: wo der Worktree liegt und wovon er ausgeht, welche ignorierten Dateien .worktreeinclude hineinkopiert, welche Aufrufe die Isolationsprüfungen ablehnen und was beim Beenden mit ihm passiert.'
	},
	docs: [
		{ page: 'worktrees', anchor: 'start-claude-in-a-worktree' },
		{ page: 'worktrees', anchor: 'choose-the-base-branch' },
		{ page: 'worktrees', anchor: 'copy-gitignored-files-into-worktrees' },
		{ page: 'worktrees', anchor: 'how-claude-code-enforces-isolation' },
		{ page: 'worktrees', anchor: 'clean-up-worktrees' },
		{ page: 'settings-reference', anchor: 'worktree-baseref' }
	],
	related: ['automation/headless', 'subagents/custom', 'plugins/team-setup']
} satisfies ModuleMetaInput;
