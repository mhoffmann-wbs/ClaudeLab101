<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

A CLAUDE.md line like "don't edit `src/legacy/`" is a request: Claude usually follows it. A **hook**
is a command that Claude Code itself runs at a fixed point of the session, every time, whatever
Claude decides. It can check a tool call before it runs, run the tests after an edit, or add
context when the session starts
(see <DocLink page="hooks-guide" anchor="set-up-your-first-hook">set up your first hook</DocLink>).

Hooks live in the `hooks` key of a settings file, so they are shared with the project or kept for
yourself like any other setting
(see <DocLink page="hooks" anchor="hook-locations">hook locations</DocLink>). Three levels decide
whether a hook runs:

- **The event** is the point in the session. `SessionStart` fires when a session starts, resumes, is
  cleared or compacted, `UserPromptSubmit` and `Stop` once per turn, and `PreToolUse` and
  `PostToolUse` around every tool call (see the <DocLink page="hooks" anchor="hook-lifecycle">hook lifecycle</DocLink>).
- **The matcher** narrows an event. On tool events it is tested against the tool name: `Edit|Write`
  is a list of exact names, anything with other characters is a regular expression. On
  `SessionStart` it is tested against how the session started (`startup`, `resume`, `clear`,
  `compact`). `UserPromptSubmit` and `Stop` ignore it
  (see <DocLink page="hooks" anchor="matcher-patterns">matcher patterns</DocLink>).
- **`if`** narrows a single handler with one permission rule, such as `Bash(git push *)` or
  `Edit(src/legacy/**)`. It works only on tool events. On any other event, a handler with `if`
  doesn't run at all.

Here are the hooks for this module's terminal task, in `lab/hooks.json`, and the moments of a
session they're tested against. Edit the JSON and see which handlers run.

<Lesson />

Read it moment by moment:

- `Read(src/fares.ts)` runs no hook: the PreToolUse matchers name `Edit` and `Bash`, and the
  PostToolUse matcher names `Edit|Write`.
- `Edit(src/fares.ts)` passes the `Edit` matcher, but the `if` rule `Edit(src/legacy/**)` doesn't
  match, so `protect-legacy.ts` is skipped. After the edit, the fares tests run.
- `Edit(src/legacy/tariff.cjs)` runs `protect-legacy.ts`. What its exit code does to the call is the
  topic of the next module.
- `npm test && git push origin main` runs `no-push.ts`: `if` checks every subcommand, and
  `git push origin main` matches `git push *`
  (see <DocLink page="hooks-guide" anchor="filter-by-tool-name-and-arguments-with-the-if-field">the if field</DocLink>).
- `Write(src/couchette.ts)` passes the `Edit|Write` matcher, but `if: Edit(src/fares.ts)` only ever
  matches `Edit` calls. To cover both tools, the docs use two handlers, one with `Edit(…)` and one
  with `Write(…)`.
- The `SessionStart` handler has the matcher `startup`, so it runs when you start `claude`, but
  not after a compaction.

<TerminalTask
	start="claude --settings lab/hooks.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Before your prompt, type `/hooks`: it lists the hooks by event, and each one shows where it is defined. Then send the prompt. Claude reads `src/legacy/tariff.cjs` and tries to edit it; the hook blocks the edit and Claude tells you why. When it tries `git push`, the second hook blocks that too. Neither call asks you first."
	instead="If Claude won't touch `src/legacy/` at all, that's `.claude/rules/fares.md` at work: tell it to try the edit anyway, so you see the hook. If Claude edits the legacy file, check that you started from the repo root with `--settings lab/hooks.json`, and that `node --version` prints 22.18 or newer. If Claude doesn't try to push at all, ask it to push main on its own."
/>

<TryThis>

- Change the push hook's `if` to `Bash(git *)`. Which moments run `no-push.ts` now?
- Add `"matcher": "Bash"` to the `Stop` group. Does anything change, and why?
- Give the `Stop` handler an `if` rule. What happens to it?
- `Write(src/fares.ts)` doesn't run the fares tests. Add a second handler so it does.

</TryThis>

Pick the event for the moment you care about, keep the matcher to the tool names, and put the
finer filter in `if`. If a hook has to stop something, remember that `if` is best-effort: for a hard
limit, use a deny rule. The next module shows what a hook's exit code and output do.
