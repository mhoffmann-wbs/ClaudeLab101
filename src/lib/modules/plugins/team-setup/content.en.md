<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Your setup in `sleeper` lives in two places. The repository holds the team's files: `CLAUDE.md`,
`.claude/settings.json`, rules, skills, agents and `.mcp.json`. Your home directory holds what
applies to you in every project. Your teammates get exactly what you commit, and the docs say which
files that should be: the file reference on
the page <DocLink page="claude-directory" anchor="file-reference">Explore the .claude directory</DocLink> has a Commit column.

Two of your files sit in the repository but belong to you alone: `.claude/settings.local.json` with
your saved approvals, and a `CLAUDE.local.md` you wrote yourself. Edit the `.gitignore`, and see what
`git add -A` would take:

<Lesson />

- **Commit the team's files.** `CLAUDE.md`, `.claude/settings.json`, `.claude/rules/`, skills,
  agents and `.mcp.json` reach a teammate only through a commit. In the clone, the settings apply
  with their allow rules waiting until the teammate trusts the folder, and each `.mcp.json` server
  asks for approval first
  (see <DocLink page="settings" anchor="share-settings-with-your-team">share settings with your
  team</DocLink> and <DocLink page="mcp" anchor="project-scope">project scope</DocLink>).
- **The local settings file keeps itself out, if Claude Code made it.** The first time Claude Code
  writes `.claude/settings.local.json` in a repository that doesn't already ignore it, it adds
  `**/.claude/settings.local.json` to your global git excludes file. A file you created by hand gets
  no such line: add it to `.gitignore` yourself
  (see <DocLink page="settings" anchor="keep-personal-settings-out-of-a-repository">keep personal
  settings out of a repository</DocLink>).
- **`CLAUDE.local.md` never does.** You create it by hand and add it to `.gitignore` yourself.
  Committed, it loads for everyone as their own private instructions
  (see <DocLink page="claude-directory" anchor="what’s-not-shown">what's not shown</DocLink>).
- **Your home directory stays yours.** `~/.claude/`, the MCP servers in `~/.claude.json` and what
  Claude saved in auto memory never reach the repository, whatever `.gitignore` says. What the team
  should know goes into `CLAUDE.md` or a rule.

Create a `CLAUDE.local.md` by hand, then ask Claude what a commit would take:

<TerminalTask
	start="echo 'Use booking GRP-4711 for manual tests.' > CLAUDE.local.md && claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude runs `git status --short --ignored` without asking, because it only reads, and finds `?? CLAUDE.local.md` among the untracked files. `git check-ignore -v CLAUDE.local.md` prints nothing, so a commit would take it. Claude adds `CLAUDE.local.md` to `.gitignore` and asks before the edit. Afterwards `git check-ignore -v CLAUDE.local.md` names that `.gitignore` line. If an earlier task left a `.claude/settings.local.json`, `git check-ignore -v` names your global excludes file and `**/.claude/settings.local.json` for it."
	instead="If Claude only explains, ask it to run the two commands. To undo, delete `CLAUDE.local.md` and the line in `.gitignore`."
/>

<TryThis>

- Untick the box: you created `.claude/settings.local.json` by hand. What does your teammate's clone
  do with it, and which line keeps it out? Tick the box again with that line in place: does Claude
  Code still touch your excludes file?
- Someone adds `.claude/` to `.gitignore` to keep personal files out. Which files does your teammate
  lose? Try `.claude/*` with `!.claude/settings.json` below it, then `.claude/` with the same `!` line.
  Why does only the first bring `settings.json` back?
- Your Claude saved in auto memory that group bookings get the group fare. Does your teammate's
  Claude know it? Where would the note have to go?

</TryThis>

The repo carries the team's setup and the commit decides what arrives. Keep the two personal files in
the repo out of it: Claude Code ignores the local settings file it writes, and `CLAUDE.local.md`
needs a `.gitignore` line from you.
