// plugins/team-setup: the Claude Code files you built up in `sleeper`, in the repository and in your
// home directory, against the repo's `.gitignore` and your global git excludes file: what a commit
// takes to your teammates, what stays yours, and what each file does in a teammate's clone.
// team-setup.test.ts pins what the text claims through sim/team (play.ts), and that the
// `.gitignore` here is the starter's.
// Docs: claude-directory#file-reference, settings#keep-personal-settings-out-of-a-repository
// (cited in sim/team).

/** Your files: repository paths from the root, home paths as `~/…`. None is committed yet. */
export const files = [
	'CLAUDE.md',
	'CLAUDE.local.md',
	'.claude/settings.json',
	'.claude/settings.local.json',
	'.claude/rules/fares.md',
	'.claude/skills/quote/SKILL.md',
	'.claude/agents/fare-reviewer.md',
	'.mcp.json',
	'~/.claude/CLAUDE.md',
	'~/.claude/settings.json',
	'~/.claude/skills/standup/SKILL.md',
	'~/.claude.json',
	'~/.claude/projects/sleeper/memory/MEMORY.md'
] as const;

/** The starter's `.gitignore`. */
export const gitignore = 'node_modules/\ndata/\n.env\n';

/** Your global git excludes file before Claude Code first writes the local settings file. */
export const excludes = '';
export const excludesFile = '~/.config/git/ignore';

/** The TryThis edits. */
export const tries = {
	localMd: `${gitignore}CLAUDE.local.md\n`,
	localSettings: `${gitignore}.claude/settings.local.json\n`,
	wholeFolder: `${gitignore}.claude/\n`,
	folderStar: `${gitignore}.claude/*\n!.claude/settings.json\n`,
	folderStarBang: `${gitignore}.claude/\n!.claude/settings.json\n`
};

/** The terminal task: a CLAUDE.local.md made by hand, then ask Claude what a commit would take. */
export const testBooking = 'GRP-4711';
export const terminalStart = `echo 'Use booking ${testBooking} for manual tests.' > CLAUDE.local.md && claude --permission-mode default`;
export const terminalPrompt =
	'Which Claude Code files in this repo would git add -A commit for my teammates, and which stay mine? Check with git status --short --ignored and git check-ignore -v, then keep my personal files out of the commit.';
