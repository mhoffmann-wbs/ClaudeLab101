<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

When you keep typing the same instructions for the same kind of job, put them in a skill: a folder
in `.claude/skills/` with a `SKILL.md` inside. YAML frontmatter on top says when to use it, the
Markdown below is what Claude follows, and the folder name is the command you type
(see <DocLink page="skills" anchor="create-your-first-skill">create your first skill</DocLink>).
A skill costs almost nothing until someone uses it: Claude only sees its description. The body
enters the conversation when the skill is invoked, and then it stays.

The `sleeper` repo has one: `quote`, which prices a trip with `scripts/quote.ts`. Edit it, pick a
message, and see what Claude gets:

<Lesson />

- **Before you type.** Claude gets one line per skill: its name and `description` (plus
  `when_to_use`), cut at 1,536 characters. The body costs nothing yet. With
  `disable-model-invocation: true` even that line goes, and Claude can't invoke the skill on its
  own; `user-invocable: false` does the opposite and takes it out of the `/` menu
  (see <DocLink page="skills" anchor="control-who-invokes-a-skill">who invokes a skill</DocLink>).
- **Who invokes it.** `/quote …` at the start of your message runs it. A question that matches the
  description lets Claude load it, with arguments it picks. `/quote` later in a message, as a word of
  its own, runs nothing yet: it's your permission for Claude to run it for this message.
- **Arguments.** `$ARGUMENTS` is everything you typed after the name, `$0` and `$1` are single
  words, and the names in `arguments` stand for positions. A missing named argument becomes empty;
  a missing `$1` stays as it is. If no placeholder takes the arguments, Claude Code appends
  `ARGUMENTS: …` (see <DocLink page="skills" anchor="pass-arguments-to-skills">pass
  arguments</DocLink>).
- **`!` commands.** A line like `` !`node scripts/quote.ts --routes` `` runs before Claude sees
  anything, and its output takes the line's place. It never asks you: a command your rules don't
  allow aborts the whole invocation. `allowed-tools` pre-approves it, and Claude's own calls that
  match, until your next message
  (see <DocLink page="skills" anchor="inject-dynamic-context">inject dynamic context</DocLink>).
- **Afterwards.** The text stays in the conversation; Claude Code doesn't read the file again.
  After a compaction it brings back the latest invocation of each skill: the first 5,000 tokens of
  each, 25,000 in all, newest first, so older skills can drop out
  (see <DocLink page="skills" anchor="skill-content-lifecycle">skill content lifecycle</DocLink>).

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="No permission prompt. Claude runs `node scripts/quote.ts NT401 couchette 2`, which fails, and tells you there's no couchette fare yet instead of naming a price. Type `/quo` afterwards: the menu shows `/quote` with `[route] [class] [passengers]`."
	instead="If Claude Code says the command is unknown, check that you started it in the `sleeper` folder and that `.claude/skills/quote/SKILL.md` exists, then run `/reload-skills`."
/>

<TryThis>

- Add `disable-model-invocation: true` to the frontmatter. What does Claude see before you type,
  and which of the four messages still reach the skill?
- Pick `/quote NT401`. What do `$cls` and `$passengers` become, and what will Claude do about it?
- Delete the `allowed-tools` line and send `/quote NT401 couchette 2`. Why does Claude never see
  the skill?
- How many skills can you invoke after `/quote` before a compaction leaves it out?

</TryThis>

A skill is a one-line description until it's used and a standing prompt once it is. Write the
description for matching, put what must hold at the top of the body, and pre-approve only the
commands the skill really runs.
