<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

When you keep handing Claude the same kind of side task with the same instructions, write a
subagent for it. A subagent is a Markdown file: YAML frontmatter on top, the system prompt below
(see <DocLink page="sub-agents" anchor="write-subagent-files">write subagent files</DocLink>). Only
`name` and `description` are required, and Claude reads the `description` to decide when to use it.
Put it in `.claude/agents/` for the project, or in `~/.claude/agents/` for all your projects.

The `sleeper` repo has one: `fare-reviewer`, which checks fare changes. What you write and what the
subagent gets aren't always the same. Edit the file and see what Claude Code makes of it:

<Lesson />

- **Which file.** When two files share a `name`, the stronger location wins: managed settings, then
  `--agents`, then `.claude/agents/`, then `~/.claude/agents/`
  (see <DocLink page="sub-agents" anchor="choose-the-subagent-scope">scope</DocLink>). A file
  without `name` or `description`, or with broken YAML, is skipped, and the next one with that name
  takes over.
- **Which fields.** Field names must match exactly; `disallowed-tools` instead of `disallowedTools`
  is ignored without an error
  (see <DocLink page="sub-agents" anchor="supported-frontmatter-fields">frontmatter reference</DocLink>).
- **Which tools.** `tools` is an allow list, `disallowedTools` a deny list applied first. Some tools
  no subagent gets, such as `AskUserQuestion`, and a subagent in the background, the default, loses
  most built-in tools outside a fixed list. `Bash` in the list means the subagent can still change
  files through the shell
  (see <DocLink page="sub-agents" anchor="restrict-which-tools-a-subagent-can-use">restrict
  tools</DocLink>).
- **Which mode.** `permissionMode` only counts while your session is in `default` or `dontAsk`. In
  `acceptEdits` or `bypassPermissions` the subagent runs in your mode, and in plan mode it stays in
  plan mode (see <DocLink page="sub-agents" anchor="permission-modes">permission modes</DocLink>).
- **Which model.** `model: sonnet` runs it on Sonnet; leave the field out and it runs on your
  session's model.

To call it yourself, name it in your prompt ("use the fare-reviewer subagent …") or mention it as
`@agent-fare-reviewer`
(see <DocLink page="sub-agents" anchor="invoke-subagents-explicitly">invoke subagents
explicitly</DocLink>). Claude Code notices a new or changed file in `.claude/agents/` within a few
seconds; no restart needed.

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="The transcript shows a row `fare-reviewer(…)` with the task Claude wrote. The reviewer reads `src/fares.ts` and `src/legacy/tariff.cjs` and reports, among other things, that couchettes have no fare. It changes no file: it runs in plan mode and has no `Edit` or `Write`."
	instead="If Claude answers without a `fare-reviewer` row, check that `.claude/agents/fare-reviewer.md` exists in the folder you started in, then ask again with “Use the fare-reviewer subagent to …”."
/>

<TryThis>

- Add a line `disallowed-tools: Bash` to the frontmatter. Does the reviewer lose `Bash`?
- Switch your session to `acceptEdits`. Which mode does the reviewer run in now, and why?
- Delete the `description` line, then tick the user-level file. Which file does Claude Code use?

</TryThis>

Write the `description` for Claude, keep `tools` as short as the job allows, and check the result
rather than the file: the scope, your session's mode and the background filter all have a say.
