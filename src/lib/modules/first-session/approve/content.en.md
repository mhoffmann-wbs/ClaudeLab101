<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

When a call asks, Claude Code stops and shows a **permission prompt**: what Claude is about to do,
then your answers. For a Bash command the prompt is titled **Bash command**, shows the command and
asks **Do you want to proceed?** The answers differ by tool, and each does something different
to the call, to the rest of Claude's turn and to your settings
(see <DocLink page="permissions" anchor="permission-system">the permission system</DocLink>).

Here is the session from the last module again, in Manual mode with no rules. The edit and the test
run ask. Pick an answer on each prompt and watch what runs, where the turn stops and what Claude
Code writes down:

<Lesson />

What the answers do:

- **Yes** runs the call once. The same call asks again next time.
- **Yes, and don't ask again** runs the call and saves an allow rule to `.claude/settings.local.json`
  at the root of the repo. The rule holds in every later session in that repo. For `npm test` the
  rule is `Bash(npm test *)`, and the ` *` means it also runs `npm test -- test/cabins.test.ts`. For a
  compound command, Claude Code saves one rule for each part that needs approval: the `tail` after
  the pipe is read-only, so only `npm test` gets a rule
  (see <DocLink page="permissions" anchor="compound-commands">compound commands</DocLink>).
- **File prompts** have no "don't ask again". Instead they offer an approval for the rest of the
  session (`Shift+Tab` selects it). It isn't saved, so in the next session the edit asks again.
- **Yes, and switch to auto mode** appears on Bash prompts only when auto mode is available to you.
  It runs the call and switches the session to auto mode
  (see <DocLink page="permission-modes" anchor="switch-permission-modes">switching modes</DocLink>).
- **No** with a comment: move to **No**, press `Tab` and type your reason. The call doesn't run, and
  Claude gets your comment and goes on working with it
  (see <DocLink page="permissions" anchor="add-a-comment-when-you-answer-a-permission-prompt">adding a comment</DocLink>).
- **No** without a comment, or `Esc`, refuses the call and stops Claude's turn. The calls after it
  never happen.

Some prompts offer only a one-time **Yes**, because a saved rule would allow more than the prompt
shows. `watch npm test` and `find … -delete` are such cases. And a rule you saved doesn't outrank an
ask rule from the project's settings: if the project asks before `npm run db:migrate`, your local
allow for it changes nothing
(see <DocLink page="settings" anchor="permission-rules-combine-differently-than-you-expected">when rules combine differently</DocLink>).
Type `/permissions` to see every rule with the file it comes from, and to remove one.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude Code asks before the test run. Choose **Yes, and don't ask again**, the option that names `npm test *`. The tests run. Now type `/permissions`: it lists the new allow rule `Bash(npm test *)` and the file it comes from, `.claude/settings.local.json`. Ask Claude to run the tests again: this time they run without a prompt. Leave Claude Code and look at `.claude/settings.local.json`: it holds the rule. When you are done, delete the file, because later tasks expect `npm test` to ask."
	instead="If the option names another command, Claude ran the tests another way (for example `node --test …`), and the rule names that command. Ask for `npm test` by name and try again. If no prompt appears at all, check that the status bar shows `manual mode on`, and that `.claude/settings.local.json` doesn't exist yet."
/>

<TryThis>

- Answer the edit with `Esc`. Which calls never happen?
- Now answer it with **No** and a comment. What changes for the test run?
- Turn on "Auto mode is available". Which prompt gets the extra option, and which doesn't?
- After "don't ask again" for `npm test`, would `npm run test` run without a prompt?

</TryThis>

Answer **Yes** when you want to see the call again next time. Save a rule only for commands you'd
run without looking, and use **No** with a comment to steer Claude instead of stopping it. Every
saved rule ends up in one file you can read, change and delete.
