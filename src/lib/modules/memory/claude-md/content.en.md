<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Claude starts every session without memory of the last one. What it should know each time, such as
the test command, the conventions and the traps in your code, goes into a `CLAUDE.md` file. Claude
Code reads it into the context at the start. You write it in plain Markdown, and Claude treats it as
instructions, not as enforced configuration. A deny rule in your settings stops a call. A "never" in
`CLAUDE.md` is a request that Claude follows the better, the more concrete it is.

There are four places for such a file, from broad to narrow
(see <DocLink page="memory" anchor="choose-where-to-put-claude-md-files">where to put CLAUDE.md
files</DocLink>): your organization's managed file, your own `~/.claude/CLAUDE.md` for every project,
the project's `CLAUDE.md` (or `.claude/CLAUDE.md`) that you commit for the team, and
`CLAUDE.local.md` next to it for your personal notes in this project. Unlike settings, these files
don't override each other. Claude Code puts them all into the context, broadest first.

Where you start matters. At launch, Claude Code loads the files in the start directory and in every
directory above it. Files in subdirectories wait until Claude reads, writes or edits another file in
that folder (see <DocLink page="memory" anchor="how-claude-md-files-load">how CLAUDE.md files
load</DocLink>). The `sleeper` repo has a `CLAUDE.md` at the top and a second one in `migrations/`.
Next to them are a user file and a local file, as you might have them. (The repo's `.claude/rules/`
folder is left out here; the next module covers it.) Start a session and let Claude work.

<Lesson />

What the timeline shows:

- **Three files at launch.** Your user file comes first, then the project file, then your local
  notes. Within a directory, `CLAUDE.local.md` comes after `CLAUDE.md`, so your personal notes are
  the last thing Claude reads there.
- **`migrations/CLAUDE.md` waits.** Reading `src/fares.ts` loads nothing new. Reading
  `migrations/002_bookings.sql` or writing a new migration loads it, once per session. Rules for one
  folder belong in that folder: they only cost context when Claude works there.
- **The HTML comment is gone.** Claude Code strips block-level HTML comments before the
  text reaches Claude. They are notes for the people who edit the file.

Keep each file short and concrete. The docs suggest under 200 lines per file, and an instruction you
can check ("Prices are integer cents") works better than a vague one ("Write clean code")
(see <DocLink page="memory" anchor="write-effective-instructions">write effective
instructions</DocLink>). Two commands help. `/init` looks at your code and writes a first
`CLAUDE.md`, or suggests improvements if one exists. `/memory` lists your instruction files and opens
one in your editor (see <DocLink page="memory" anchor="view-and-edit-with-/memory">view and edit with
/memory</DocLink>). To see which files a session has loaded so far, run `/context all` and look under
**Memory files**.

Start Claude Code in the `sleeper` folder and run `/context all` first. Under **Memory files** you
see `CLAUDE.md` and `.claude/rules/testing.md` (a rule, see the next module), plus your own
`~/.claude/CLAUDE.md` if you have one. Then send the prompt.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude reads the file and answers `bookings`. Run `/context all` again: **Memory files** now lists `migrations/CLAUDE.md` as well. Reading a file in `migrations/` loaded it."
	instead="If `migrations/CLAUDE.md` is missing, check that Claude read a file in `migrations/`, and not just searched it with `grep`. Ask it to open the file with the Read tool. If not even `CLAUDE.md` is listed, you didn't start in the `sleeper` folder."
/>

<TryThis>

- Start in `sleeper/migrations/`. Which files load at launch now, and which one comes last?
- Let Claude read `migrations/CLAUDE.md` itself, in a new session. Does it load as an instruction
  file?
- Which of the four files does a teammate get who clones the repo?

</TryThis>

Put each instruction where its scope fits: team facts in the committed `CLAUDE.md`, folder-specific
ones in that folder, your personal habits in `~/.claude/CLAUDE.md` or `CLAUDE.local.md`. All of them
add up in the context, so every line costs something in every session that loads it.
