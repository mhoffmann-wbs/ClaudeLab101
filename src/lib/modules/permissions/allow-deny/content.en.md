<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Before Claude Code runs a shell command, edits a file or fetches a page, it checks the call against
your permission rules. Each rule sits in one of three lists in a settings file: **allow** runs the
call without asking, **ask** shows you a prompt first, **deny** refuses it. A call that no rule
matches falls back to the permission mode; in the default mode, that means Claude Code asks you.

The order is fixed: deny first, then ask, then allow. The first list with a matching rule decides,
and how specific a rule is doesn't matter. So an allow rule can never carve an exception out of a
deny rule, as the docs on <DocLink page="permissions" anchor="manage-permissions">managing
permissions</DocLink> say.

The Night Train repo `sleeper` has these project settings. Claude may run npm scripts and commit,
but database migrations need your OK, and pushing or reading `.env` is off limits. Below are calls
Claude might make while working on the fares code. Edit the rules or switch the mode and watch the
decisions change.

<Lesson />

A few of these are worth a second look:

- `npm run test` runs, but `npm test` asks. A rule matches the command text, and `Bash(npm run *)`
  covers only commands that start with `npm run`. Put the `*` after the part that decides what the
  program does (see <DocLink page="permissions" anchor="wildcard-patterns">wildcard
  patterns</DocLink>).
- `npm run db:migrate` asks, although `Bash(npm run *)` would allow it: ask comes before allow.
- `npm run test && git push` is refused as a whole. Claude Code splits a compound command at `&&`,
  `;`, `|` and friends (see <DocLink page="permissions" anchor="compound-commands">compound
  commands</DocLink>). A deny or ask rule applies if any part matches; an allow needs every part allowed.
- `git -C . push` only asks. It's a push written another way, and `Bash(git push *)` doesn't match its
  text. Bash rules steer what Claude usually does; they aren't a security boundary.
- `git status` runs although no rule mentions it: it's one of the built-in read-only commands.

<TerminalTask
	start="claude --permission-mode default --settings lab/allow-deny.json"
	prompt={task.prompt}
	expect="Claude runs the tests without asking if it uses `npm run test`. When it tries `git push`, Claude Code refuses the command, and Claude tells you it isn't allowed to push."
	instead="If Claude runs `npm test`, you get a prompt: that is the rule-text mismatch from above. Answer **No**, or add `Bash(npm test)` to the allow list in `lab/allow-deny.json` and start again."
/>

<TryThis>

- Add `"Bash(npm test)"` to `allow`. Which call changes, and which reason does it show now?
- Move `"Bash(git push *)"` from `deny` to `allow`. What happens to `npm run test && git push`?
- Switch the mode to `dontAsk`. Every call that asked is now refused. Then try `bypassPermissions`:
  which calls still ask, and which are still refused?
- Type `timeout 60 npm run test` into your own command. Why does it still run?

</TryThis>

Rules are checked by Claude Code, not by the model, so they hold whatever the prompt says. Keep the
deny list for what must never happen, the ask list for what you want to see first, and allow the
routine commands that would otherwise interrupt you all day.
