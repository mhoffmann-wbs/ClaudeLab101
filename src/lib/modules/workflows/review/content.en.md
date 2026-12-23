<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Before you commit what Claude did, read it. `/diff` shows the changes in your working tree without
leaving Claude Code: Claude's edits and anything else you haven't committed. Its **Current** view
reads from git. Its turn views (`T1`, `T2`, …) show one prompt's edits, and they come from Claude's
file edits, not from git: a change made with a shell command only shows up under **Current**
(see <DocLink page="interactive-mode" anchor="review-changes-with-%2Fdiff">review changes with
/diff</DocLink>).

Then let someone who didn't write the code look at it. `/code-review` reviews your branch for
correctness bugs. In a terminal it runs as a background subagent with its own context window, so it
hasn't seen your conversation and doesn't fill it. With no target it reads your branch's commits plus
the uncommitted changes to **tracked** files
(see <DocLink page="code-review-local" anchor="choose-what-to-review">choose what to
review</DocLink>).

Undoing has the same catch: each tool reaches different changes. Here is a session with two prompts.
Claude fixes the split cabins with a test and a new file, a `sed` command renames `PLACES`, a
migration creates the database, and you add a comment in your editor:

<Lesson />

- **The turn views** show Claude's three file edits and nothing else.
- **`/code-review`** reads every change to a tracked file, the `sed` rename and your comment
  included, but not the new `src/cabinPick.ts`: git doesn't track it yet.
- **`/rewind`** puts back the files Claude edited and takes your comment with it. The docs don't say
  what happens to a file Claude created; the simulator assumes the restore removes it, so check
  with `git status` afterwards. The rename stays, because only Bash touched those files
  (see <DocLink page="checkpointing" anchor="limitations">limitations</DocLink>).
- **`git restore .`** resets every tracked file, the rename included, but leaves the new file alone.
- **The database** is in `data/`, which `.gitignore` lists. None of the four sees it.

Checkpoints are for backing out within a session; they don't replace version control
(see <DocLink page="checkpointing" anchor="not-a-replacement-for-version-control">not a replacement
for version control</DocLink>). A commit is the undo that lasts. Claude can write it for you: it
reads the diff and runs `git add` and `git commit`, which ask you unless an allow rule approves them.
One more thing to know about `/code-review --fix`: in the background its edits happen outside your
checkpoints, so `/rewind` doesn't put back files Claude hadn't already edited. Use git for those.

<TerminalTask
	start="claude --settings lab/verify.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Do this after the verify task, while the cabin fix is still uncommitted. Type `/diff` first: you see `src/booking.ts` and `test/booking.test.ts`. Then type `/code-review`: the review runs in the background and its findings arrive in the conversation. Then send the prompt. Claude may run `git status` and `git diff` without asking, since they are read-only. Before `git add` and `git commit`, Claude Code asks you. `git log -1` shows the message Claude wrote."
	instead="If `/diff` opens a dialog above the prompt instead of a panel, your terminal uses the classic renderer or is narrower than 110 columns; the changes are the same. If there is nothing to review, do the verify task first, or change any file."
/>

<TryThis>

- Which of Claude's edits does `/code-review` miss, and what makes it see that change?
- Where does the `sed` rename show up, and what does `/rewind` do with it?
- What does `git restore .` undo that `/rewind` leaves in place, and why?

</TryThis>

Review the working tree, not just Claude's turns: `/diff` for your own read, `/code-review` for a
second opinion, and `git add` for new files first. Then commit, and let the commit be your undo.
