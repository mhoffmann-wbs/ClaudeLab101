<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Your permission rules cover the calls you thought of. Every other call is decided by the
**permission mode**: it asks you, approves the call, or refuses it. The mode sets the baseline and
the rules sit on top of it. Deny rules hold in every mode, and so do ask rules, except that
`dontAsk` turns their prompt into a refusal (see the table
of <DocLink page="permission-modes" anchor="available-modes">available modes</DocLink>).

There is a sixth mode, `auto`. There a classifier model reviews each call instead of you, and
since v2.1.283 interactive terminal sessions start in it unless you pick another mode. A classifier
can't be simulated, so the matrix below leaves it out, and the terminal tasks in this app name their
mode with `--permission-mode`. That way you see the prompts the text describes. Plan mode is shown
as it behaves when auto mode isn't available, or when the `useAutoModeDuringPlan` setting is off.

The `sleeper` repo has a small project settings file this time: the tests may run, migrations ask,
and `.env` is off limits. Here are the same calls in each mode. Pick a mode to see why.

<Lesson />

Read the matrix column by column:

- **`default`** runs reads inside the working directory, read-only commands and your allow rules.
  Everything else that no deny rule refuses asks you. The status bar calls it Manual mode.
- **`acceptEdits`** also runs file edits and the filesystem commands `mkdir`, `touch`, `rm`, `rmdir`,
  `mv`, `cp` and `sed`, as long as the paths are inside your working directories. Other commands,
  such as `npm install`, still ask
  (see <DocLink page="permission-modes" anchor="auto-approve-file-edits-with-acceptedits-mode">acceptEdits mode</DocLink>).
- **`plan`** is for research: Claude reads, explores and writes a plan. Edits wait until you approve
  the plan.
- **`dontAsk`** turns every prompt into a refusal. Its column never says "asks you", so a run in CI
  can't hang on a question. Only reads, read-only commands and your allow rules get through.
- **`bypassPermissions`** runs almost everything, including writes to protected paths such as
  `.claude/settings.json`. Deny rules still refuse, ask rules still ask, and removing a critical path
  like `rm -rf ~` still asks: see
  the <DocLink page="permission-modes" anchor="actions-no-mode-auto-approves">actions no mode
  auto-approves</DocLink>. Use it only in a container or VM.

`.claude/settings.json` is one of
the <DocLink page="permission-modes" anchor="protected-paths">protected paths</DocLink>. Each mode has
its own answer for writes there, and no allow rule changes it.

To switch modes, press `Shift+Tab` during a session. It cycles `default` → `acceptEdits` → `plan`,
plus `auto` when it is available. `bypassPermissions` only joins the cycle if you started with it
enabled, and `dontAsk` never does. To start in a mode, pass `--permission-mode`, or set
`permissions.defaultMode` in a settings file. A project's settings can't start you in `auto` or
`bypassPermissions`, though
(see <DocLink page="permission-modes" anchor="switch-permission-modes">switching modes</DocLink>).

<TerminalTask
	start="claude --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="The status bar shows `⏵⏵ accept edits on`. Claude changes `src/fares.ts` without asking. When it wants to run `npm test`, Claude Code asks you: acceptEdits approves edits and filesystem commands, not test runs. Approve it. A test that expects couchettes to have no fare now fails, and Claude fixes that test without asking too."
	instead="If `npm test` runs without a prompt, an allow rule in your own `~/.claude/settings.json` approves it. Type `/permissions` to see which one. If the status bar shows another mode, press `Shift+Tab` until it reads `accept edits on`."
/>

<TryThis>

- Pick `acceptEdits` and type `touch src/couchette.ts` as your own command. Then try
  `timeout 5 touch src/couchette.ts`. Why does the second one ask?
- Type `mkdir ../elsewhere`. In which modes does it run, and why not in `acceptEdits`?
- Which two calls ask even in `bypassPermissions`? What do they have in common?

</TryThis>

Choose the mode for the work in front of you: `default` when you want to see each step, `acceptEdits`
when you review the diff afterwards, `plan` before a change you don't understand yet, and `dontAsk`
with a short allow list for scripts. The rules you set stay in force in all of them.
