<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalCommand } from './examples.ts';
</script>

A skill is for one kind of job. When you want **every** answer in a session to look a certain way,
shorter, with explanations, or in another role entirely, that's an output style: a set of
instructions Claude Code sends with every request. Four come built in (Proactive, Concise,
Explanatory, Learning), and Default is none at all
(see <DocLink page="output-styles" anchor="built-in-output-styles">built-in output styles</DocLink>).
Your own is a Markdown file in `.claude/output-styles/`.

The `sleeper` repo has one: `Timetable`, which puts the answer in a table first. Edit it, pick it,
and see where it ends up:

<Lesson />

- **Picking it.** `/output-style timetable` ignores case and saves your choice to
  `.claude/settings.local.json`. Writing the `outputStyle` field yourself works too, but there the
  name must match its case: `Timetable`. With no `name` in the frontmatter, the file name is the
  style's name
  (see <DocLink page="output-styles" anchor="change-your-output-style">change your output style</DocLink>).
- **The system prompt.** A style adds its instructions to Claude Code's own. A custom style also
  takes something away: on the full system prompt it drops the section on how to scope changes,
  write comments and verify work, unless you set `keep-coding-instructions: true`. Newer models,
  `claude-opus-5-5` among them, start on a shorter prompt that has no such section, so there the
  field changes nothing; `CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT=0` brings back the full one
  (see <DocLink page="output-styles" anchor="how-output-styles-work">how output styles work</DocLink>).
- **Where it sits.** Picked before you start, the style is part of the system prompt. Switched
  during a session, it arrives as a message, and your next message is the first one answered in it.
  The system prompt and everything before stay as they were, so the prompt cache still holds
  (see <DocLink page="prompt-caching" anchor="changing-output-style">changing output style</DocLink>).
  A compaction doesn't remove it.
- **Who follows it.** Your conversation and a fork, which inherits both. Explore and your own
  subagents run their own system prompt and answer as before.
- **What it can't do.** A style is an instruction, not a guarantee. What Claude should know about
  the project belongs in `CLAUDE.md`; what must happen every time belongs in a hook
  (see <DocLink page="output-styles" anchor="choose-between-an-output-style-and-other-features">choose
  between an output style and other features</DocLink>).

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalCommand}
	expect="Claude Code switches to Timetable. Now ask `Which routes do we run, and when do they leave?`: the answer starts with a table of NT401, NT415 and NT432 with their departure times, followed by no more than three sentences. `.claude/settings.local.json` now holds an `outputStyle` entry. Switch back with `/output-style default`."
	instead="If `/output-style` doesn't list Timetable, check that you started Claude Code in the `sleeper` folder and that `.claude/output-styles/timetable.md` exists. Claude Code reads style files when it starts, so restart it after creating or editing one."
/>

<TryThis>

- Delete the `keep-coding-instructions: true` line. What changes in the system prompt on
  `claude-opus-5-5`, and what on `claude-sonnet-4-6`?
- Pick the style through the setting and type `timetable`. Which style is active, and what would
  the command make of the same name?
- Switch it during the session. Where do the instructions go, and why does Claude still read the
  system prompt from the cache?
- You ask the `fare-reviewer` subagent to check a change. Does its report come back as a table?

</TryThis>

An output style sets how Claude answers, for the whole session and every turn of it. Keep it about
voice and format, set `keep-coding-instructions: true` when Claude should still code the usual way,
and leave project knowledge to `CLAUDE.md`.
