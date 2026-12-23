<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

A change you haven't thought through yet goes better in four steps: Claude **explores** the code,
writes a **plan**, you approve it, and only then does it **code** and **commit**. Plan mode is the
part of Claude Code that keeps those steps apart. In plan mode Claude reads files, runs commands to
look around and writes a plan. Edits through its file tools wait until you approve the plan
(see <DocLink page="permission-modes" anchor="analyze-before-you-edit-with-plan-mode">plan
mode</DocLink>).

You get there in three ways: start with `claude --permission-mode plan`, press `Shift+Tab` until the
status bar shows `⏸ plan mode on`, or put `/plan` in front of a single prompt. The prompt itself
still matters. Name the file, say what done looks like, and Claude's plan starts from what you know
instead of a guess (see <DocLink page="best-practices" anchor="write-a-specific-prompt">write a
specific prompt</DocLink>).

When the plan is ready, Claude asks how to go on. Each answer that approves the plan also leaves plan
mode and switches the session to another mode, and that mode decides what still asks you
(see <DocLink page="permission-modes" anchor="review-and-approve-a-plan">review and approve a
plan</DocLink>). Pick an answer:

<Lesson />

- **Explore** runs without a prompt: reads in the working directory, `grep` from the read-only set,
  and `npm test` through the allow rule.
- **Yes, auto-accept edits** switches to `acceptEdits`. The two edits run, but `git add` and
  `git commit` still ask: they are no file edits.
- **Yes, manually approve edits** switches to `default`. You see each edit before it happens.
- **No, keep planning** stays in plan mode, and you tell Claude what to change. The edits would
  still wait.

Two things the picture leaves out. If auto mode is available to you, the first answer reads
**Yes, and use auto mode**, and while you plan a classifier reviews shell commands instead of asking
you. And a shell command that runs during planning can change your files: plan mode holds back
Claude's file tools, not every command. Press `Ctrl+G` at the prompt to edit the plan in your editor
before Claude starts.

<TerminalTask
	start="claude --settings lab/plan-mode.json --permission-mode plan"
	prompt={task.prompt}
	expect="The status bar shows `⏸ plan mode on`. Claude reads `src/fares.ts` and `test/fares.test.ts` and may run `npm test`, all without asking. Then it shows a plan and asks how to proceed. Choose **Yes, manually approve edits**: Claude Code asks you before each edit, and again before `git add` and `git commit`."
	instead="If the first option reads **Yes, and use auto mode**, auto mode is available in your session; pick the manual option anyway. If Claude starts editing without a plan, check the status bar: you are not in plan mode. Run `git checkout src test` to start over."
/>

<TryThis>

- Pick **Yes, auto-accept edits**. Which calls still ask, and why?
- Add allow rules so that the commit needs no prompt after either **Yes**. Which two rules do you
  need?
- Add `"Edit"` to the allow list. Why does it change the edits after **Yes, manually approve edits**,
  but not after **No, keep planning**?

</TryThis>

Plan before a change you don't understand yet, and skip it for a one-line fix. The answer at the
end of the plan is also a choice of mode: approve with `acceptEdits` when you'll read the diff
afterwards, and with `default` when you want to see every step.
