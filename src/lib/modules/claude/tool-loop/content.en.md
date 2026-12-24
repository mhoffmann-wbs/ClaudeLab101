<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

On its own, a model can only reply with text. Claude Code gives it tools. When Claude wants to read
a file, edit one or run a command, its reply is a **tool call**. Claude Code checks the call against
your permissions, runs it and sends the result back in the next request. Claude reads the result
and decides what to do next: another tool call, or an answer. The answer ends the turn. This is the
**agentic loop**, and Claude Code is the layer around the model that runs it
(see <DocLink page="how-claude-code-works" anchor="the-agentic-loop">the agentic loop</DocLink>).

The docs describe three phases that blend into each other: **gather context**, **take action** and
**verify results**. How often Claude goes round depends on what you ask. Here is a question and a
change in the `sleeper` repo, started with `lab/tool-loop.json` in acceptEdits mode:

<Lesson />

What the two prompts show:

- **A question only gathers.** Claude reads `src/fares.ts`, follows the surcharge into the legacy
  tariff and answers: two tool calls and three requests to the model, and no file changes.
- **A change goes round.** Claude reads the fares and their test, edits `src/fares.ts` and runs
  `npm test`. The run fails: an old test still expects couchettes to have no fare. Claude reads the
  failure, edits the test and runs the tests again. That's seven requests for one prompt, and every
  result goes back into the context before the next one (see
  <DocLink page="how-claude-code-works" anchor="tools">tools</DocLink>).
- **Claude picks the steps.** The prompt names the file and the check, but not which files to read
  or what to do about a failing test. Claude decides that from what each result tells it.

You're part of the loop too
(see <DocLink page="how-claude-code-works" anchor="interrupt-and-steer">interrupt and
steer</DocLink>):

- **Esc** stops Claude at once. The running tool call is canceled, the work done so far stays (the
  fares edit is in the file), and Claude waits for your next prompt. The turn ends without Stop hooks.
- **A message you type while Claude works** is queued. Once the running tool calls finish, Claude
  reads it in the same turn and adjusts its next step. No need to stop and start again
  (see <DocLink page="interactive-mode" anchor="queue-messages-while-claude-works">queue messages
  while Claude works</DocLink>).

<TerminalTask
	start="claude --permission-mode acceptEdits --settings lab/tool-loop.json"
	prompt={terminal.prompt}
	expect="Claude reads `src/fares.ts` (and probably the test), edits the fares and runs `npm test`. One test fails: `couchettes have no fare yet`. Claude edits `test/fares.test.ts` and runs `npm test` again, and this time it passes. Now run `git restore .` to undo, send the same prompt, and while `npm test` runs type `Use NT432 for the new test, not NT401.` and press Enter. Your message shows as queued, and once the test run has finished Claude takes it into account."
	instead="Claude may take other steps, such as running only `node --test test/fares.test.ts`, which isn't in the allow rule, so Claude Code asks first. If the first test run passes, Claude fixed the old test before running anything; the loop is shorter, not wrong."
/>

<TryThis>

- Switch between the question and the change. Which phases does each one go through, and how many
  requests does each take?
- Press Esc during the first test run. Which files have changed, and what's still broken?
- Queue the message instead. Does Claude read it before or after the test run, and does the turn
  end any differently?

</TryThis>

Every prompt is a loop of tool calls and results. Claude chooses each step from what the last one
returned. Give it a way to check its work, and step in with Esc or a queued message when it heads the
wrong way.
