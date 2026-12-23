<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Two moments are worth a hook in almost every project. **After an edit**, a `PostToolUse` hook can
format the file or run its tests. The docs' first example runs Prettier on every file Claude edits
(see <DocLink page="hooks-guide" anchor="auto-format-code-after-edits">auto-format code after
edits</DocLink>). **Before Claude stops**, a `Stop` hook can check that the work is really done.

Neither can undo anything: the edit has already happened. What they can do is talk back. A
`PostToolUse` hook that blocks puts its reason next to the tool result, so Claude reads it before its
next step (see <DocLink page="hooks" anchor="posttooluse-decision-control">PostToolUse decision
control</DocLink>). A `Stop` hook that blocks keeps Claude working, with your reason as the next
instruction (see <DocLink page="hooks" anchor="stop-decision-control">Stop decision control</DocLink>).

One detail decides whether Claude hears about a failure: `node --test` exits 1 when a test fails,
and exit 1 is a non-blocking error. You'd see a notice; Claude wouldn't. So the starter's
`.claude/hooks/run-tests.ts` runs the tests and turns a failure into exit 2, with the end of the test
output on stderr.

Here Claude adds couchette fares. That breaks a test in `test/fares.test.ts`, which still expects
couchettes to have no fare. Switch the two hooks on and off:

<Lesson />

- **No hooks:** Claude finishes and tells you it's done. The broken test is yours to find.
- **`PostToolUse`:** the failure comes back right after the edit. Claude reads the test, fixes it,
  and only then says it's done.
- **`Stop`:** Claude says it's done, the hook runs the tests and blocks, and Claude goes back to
  work. That catches the failure too, but only at the end.
- **Both:** the `PostToolUse` hook catches it first, and the `Stop` hook finds nothing left and
  lets Claude stop.

A `Stop` hook that always blocks would keep Claude going forever. Claude Code stops that after
eight continuations in a row, but your hook should end it sooner: the hook's input says
`stop_hook_active: true` when Claude is already continuing because of a Stop hook, and
`run-tests.ts` lets Claude stop then (see <DocLink page="hooks" anchor="stop">Stop</DocLink>).

<TerminalTask
	start="claude --settings lab/after-edits.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Claude edits `src/fares.ts`. Below the edit you see that the `PostToolUse` hook blocked, with the failing test `couchettes have no fare yet`. Claude then changes `test/fares.test.ts` without being asked and finishes with the tests passing. Run `git diff` afterwards: both files changed."
	instead="If Claude runs `npm test` itself before the hook gets to say anything, the result is the same, just found another way. If the test file stays as it was, check `/hooks` for both hooks. Then run `git checkout src test` to start over."
/>

<TryThis>

- Switch both hooks off. What does Claude tell you, and what is left broken?
- Switch on only `Stop`. When does Claude learn about the failure, and what has it already told
  you by then?
- With both hooks on, how often does `run-tests.ts` run in this session?

</TryThis>

Put the quick check on `PostToolUse`, so the feedback arrives while Claude is still working on the
file. Put the final check on `Stop`, and let it step aside when `stop_hook_active` is set. In both,
exit 2 is what makes Claude listen.
