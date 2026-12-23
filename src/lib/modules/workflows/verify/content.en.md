<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Claude stops when the work looks done. If it has nothing to run that says whether the work really
_is_ done, "looks done" is all it has, and you become the test suite. Give it something that comes
back pass or fail, and Claude can close the loop itself: change the code, run the check, read the
output, fix, run again
(see <DocLink page="best-practices" anchor="give-claude-a-check-to-run">give Claude a check to
run</DocLink>).

A check only helps if it covers the change. The `sleeper` repo has a real bug: `createBooking`
hands out the first free beds wherever they are. With bed `4-01-1` sold, a couple gets `4-01-2` and
`4-02-1`, two different cabins. All 16 tests pass anyway, because none of them books a couple into a
half-taken cabin. So "run the tests" can't tell a fix from no fix. Writing the test first can: it has
to fail before the fix and pass after it
(see <DocLink page="common-workflows" anchor="work-with-tests">work with tests</DocLink>).

Here is the same fix with three prompts. Claude's steps are a script; what runs, what asks you and
what each check shows come from the simulator and the starter repo:

<Lesson />

- **Just the fix:** Claude reads, edits and reports. Nothing ran.
- **The fix, then the tests:** one green run. It looks like proof, but the same run was green before
  the fix.
- **A failing test first:** the new test fails with exactly the bug (`4-01-2` and `4-02-1`), then
  passes after the fix. Red, then green, is the evidence.

Every test run is a Bash call. Without an allow rule for `npm test`, Claude Code asks you each time,
and the loop stops until you answer. The starter's `CLAUDE.md` names `npm test` as the command that
runs the tests; that line tells Claude which check to use.

Ask Claude for evidence too: the command it ran and its output. "All tests pass" on its own tells you
little. If you want Claude Code rather than Claude to insist on the check,
use <DocLink page="goal">/goal</DocLink>, where a model checks your condition after every turn, or a
`Stop` hook that runs the tests
(see <DocLink page="best-practices" anchor="enforce-the-check-with-a-stop-hook">enforce the check with
a Stop hook</DocLink>).

<TerminalTask
	start="claude --settings lab/verify.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Claude reads `src/booking.ts` and `test/booking.test.ts` and adds a test. The first `npm test` runs without asking and fails: the new test gets `4-01-2` and `4-02-1`. Claude then changes `createBooking`, runs `npm test` again, and finishes with all tests passing and the output to show for it."
	instead="`test/upgrade.test.ts` fails now and then on purpose; if it is the only failure, ask Claude to run the tests again. If `npm test` asks you, Claude Code didn't load `lab/verify.json`: check the start command. Run `git checkout src test` to start over."
/>

<TryThis>

- Pick **the fix, then the tests**. Would that run have been green before Claude's edit too?
- Turn off the allow rule. How often does Claude Code ask you with **a failing test first**, and for
  which call?
- Why does the prompt ask Claude to watch the new test fail before it fixes anything?

</TryThis>

Before Claude changes something, make sure there is a check that fails without the change. Put the
command in `CLAUDE.md`, allow it, and ask for the output at the end.
