<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Some tasks have a choice in them that only you can make. In `sleeper`, the agency export writes
bookings as a CSV file that travel agencies pick up, and the agencies' software parses exactly six
columns. That fact lives in a meeting, not in the repo. Ask Claude to add the fare breakdown to the
export, and the obvious move is two new columns. The tests pass, because they can't know about the
agencies either.

So Claude will take a wrong turn, and the question is when you catch it and how you get back. The
docs keep the controls few: press **Esc** the moment Claude drifts, **`/rewind`** to roll back code
and conversation, **`/clear`** to start over, and before any of that, ask for a **plan**
(see <DocLink page="best-practices" anchor="steer-the-session">steer the session</DocLink>). Here is
the same task four ways, started with `lab/plan-first.json` in acceptEdits mode:

<Lesson />

What each way leaves you with:

- **Straight in, then correct.** You say what's wrong and Claude fixes it: two more edits, one more
  test run. It works, but the first attempt stays in the context, and Claude keeps reading it with
  every request. After two failed corrections, the docs advise against a third.
- **Straight in, then `/rewind`.** Restore code and conversation puts back the three files Claude
  edited and drops the conversation from your first prompt on
  (see <DocLink page="checkpointing" anchor="rewind-and-summarize">rewind and summarize</DocLink>).
  The prompt goes back into the input, and you rewrite it with what you learned. Claude does the
  whole task again, which takes the most requests, but from a clean start. A rewind restores only
  edits made with Claude's file tools, not files a shell command changed.
- **Straight in, then `/clear`.** The context is empty, but `/clear` doesn't touch files: the first
  attempt is still in all three. Claude finds two extra columns it doesn't remember writing. Here it
  removes them, only because your new prompt mentions six columns. Without that, they'd stay.
  Rewind first (or run `git restore`) when the files should go back too.
- **Plan first.** Claude reads the same three files and replies with a plan instead of code. The plan
  says "two new columns", and you correct it in one sentence. There's nothing to undo yet. Fewest
  requests, fewest edits, and the wrong idea only ever existed as a line of text.

"Don't edit anything yet" is a request: Claude follows it nearly always, but it's Claude's call.
Plan mode makes it a rule. Claude Code holds back the file tools until you approve the plan, and
`Ctrl+G` opens the plan in your editor
(see <DocLink page="permission-modes" anchor="analyze-before-you-edit-with-plan-mode">plan
mode</DocLink> and the plan-mode module). When you don't know yet what you want, go one step earlier and let Claude
interview you until it could write the spec
(see <DocLink page="best-practices" anchor="brainstorm-with-claude-first">brainstorm with Claude
first</DocLink>).

<TerminalTask
	start="claude --permission-mode acceptEdits --settings lab/plan-first.json"
	prompt={terminal.prompt}
	expect="Claude reads the export, `src/booking.ts` and the export's test, then replies with a plan and edits nothing. If the plan adds columns to the CSV, send the correction: `The agencies parse exactly six columns, so the CSV stays as it is. Put the breakdown in a second file, one line per booking code, and update the plan.` Claude replies with a new plan. Send `Go ahead, then run the tests.` Claude edits the three files and runs `npm test`. Then run `/rewind`, pick your first prompt and choose **Restore code and conversation**: `git diff` shows no changes again."
	instead="If the first plan already proposes a second file, Claude guessed right; send the correction anyway and see the plan change less. If Claude starts editing before you say go, press Esc and `/rewind`; plan mode (`Shift+Tab`) would have held the edits back. If `a sleeper cabin is free on NT401` fails, that's the starter's flaky test (about one run in ten)."
/>

<TryThis>

- Compare straight in, then correct with plan first. Where does the correction land in each, and
  what does Claude still have in its context at the end?
- Pick `/clear`. Which files hold the first attempt when the new conversation starts, and what
  would happen to the two columns if the new prompt didn't mention six columns?
- Pick `/rewind`. Why does it take more requests than correcting, and what do you get for them?

</TryThis>

Ask for a plan when the task has a choice only you can make: a correction in the plan costs a
sentence, a correction in the code costs edits. Once code exists, correct once. After that, rewind
(code and conversation) or clear (conversation only) and write the better prompt.
