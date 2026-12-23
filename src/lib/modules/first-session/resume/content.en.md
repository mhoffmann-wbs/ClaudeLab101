<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Every prompt you send creates a **checkpoint**, a restore point for the files Claude edits. Run
`/rewind`, or press `Esc` twice on an empty prompt, to open the rewind menu. It lists the prompts you
sent; pick one and choose what to restore
(see <DocLink page="checkpointing" anchor="rewind-and-summarize">rewind and summarize</DocLink>):

- **Restore code and conversation** puts the files and the conversation back to the moment you sent
  that prompt.
- **Restore conversation** goes back in the conversation and keeps the files as they are.
- **Restore code** puts the files back and keeps the conversation.

When you restore the conversation, the prompt you picked comes back into the input, so you can
change it and send it again. The two code options only appear when there is something to put back.
The menu can also summarize part of the conversation instead, like a targeted `/compact`.

Here is a session in the `sleeper` repo with three prompts. Claude edits two files with its own
tools, a `sed` command renames `PLACES` in two files, a migration creates the database, and you
change two files in your editor along the way. Pick a checkpoint and an action:

<Lesson />

A checkpoint isn't a snapshot of the whole repo. It covers the files Claude changed with its file
tools, and a restore leaves everything else alone
(see <DocLink page="checkpointing" anchor="limitations">limitations</DocLink>):

- **A file only Bash changed stays.** The rename in `src/seatmap.ts` survives every restore.
- **Bash changes to a file Claude had already edited are undone.** `src/cabins.ts` loses the rename
  along with Claude's edit.
- **Your own changes to such a file are lost.** Your comment in `src/cabins.ts` disappears, while
  your fix in `src/fares.ts` stays. Commit or copy your work before you restore.
- **The database stays.** `npm run db:migrate` created it with a Bash command, so no checkpoint
  covers it. And changes outside your machine, such as a remote database, an API call or a deploy,
  can't be checkpointed at all
  (see <DocLink page="how-claude-code-works" anchor="undo-changes-with-checkpoints">undoing changes</DocLink>).

Checkpoints help you try something and back out within a session. They don't replace git.

**Sessions are saved as you work.** You can leave and come back
(see <DocLink page="sessions" anchor="resume-a-session">resume a session</DocLink>):

- `claude --continue` reopens the most recent session in the current folder.
- `claude --resume` opens a picker of your sessions; `/resume` does the same inside a session.
- A resumed session has its conversation, its model and its permission mode back. A session in
  Manual mode comes back in Manual mode (unless a settings file sets another `defaultMode`), and `/rewind` still works, since the checkpoints are saved with the
  conversation.
- Some launch flags aren't restored, `--settings` among them. A session you started with
  `claude --permission-mode default --settings lab/allow-deny.json` needs
  `--settings lab/allow-deny.json` again
  (see <DocLink page="sessions" anchor="flags-to-pass-again-when-you-resume">flags to pass again</DocLink>).

`/clear` starts a new conversation with an empty context. The old one isn't gone: `/resume` brings
it back
(see <DocLink page="sessions" anchor="manage-context-within-a-session">managing context</DocLink>).
Use `/clear` when you move on to an unrelated task, so the earlier one doesn't fill the context.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude asks before editing `src/cabins.ts`; choose **Yes**. Then type `/exit` and start again with `claude --continue`: the conversation is back, and the status bar shows `⏸ manual mode on`. Press `Esc` twice: the rewind menu lists your prompt. Select it and choose **Restore code**. `src/cabins.ts` is back as it was, and the conversation is still there."
	instead="If the menu doesn't open, the input wasn't empty: the first `Esc` pair cleared it, so press `Esc` twice again, or type `/rewind`. If **Restore code** is missing, Claude didn't edit a file with its own tools in that turn, for example because you refused the edit."
/>

<TryThis>

- Restore code to before prompt 2. Why does `src/seatmap.ts` keep the rename when `src/cabins.ts`
  loses it?
- Restore code to before prompt 3. Which of your two changes survives, and why?
- Pick **Restore conversation**. What happens to the files, and what ends up in the input?

</TryThis>

Rewind is for undoing Claude's last few steps in a session, and `--continue` is for picking a session
up again. Neither replaces a commit: commit before you try something risky, and anything that left
the files, such as a database or a deploy, stays done.
