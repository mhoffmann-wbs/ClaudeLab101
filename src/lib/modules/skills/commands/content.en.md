<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import Met from './Met.svelte';
	import { terminal } from './examples.ts';
</script>

You've used a dozen commands by now: `/context` to see the window, `/rewind` to undo, `/diff` before
a commit. A command controls Claude Code itself rather than asking Claude for something, and it
counts only at the **start** of your message. Whatever follows the name becomes its arguments:
`/compact keep the fare decisions` compacts with that focus, while `please /compact` is an ordinary
prompt to Claude (see the <DocLink page="commands">commands reference</DocLink>).

Most commands are built in: Claude Code runs fixed logic. A few are **bundled skills**, marked
_Skill_ in the docs' table: `/code-review` and `/doctor` hand Claude a prompt, and Claude does the
work with its tools (see <DocLink page="skills" anchor="bundled-skills">bundled skills</DocLink>).
Your own skills work the same way; that's the next module.

Type `/` and the menu filters as you go. It highlights the top suggestion when your letters match a
name or an alias, from its start or from a word inside it, and it ignores `-`, `_` and `:`. Enter
runs what's highlighted. After a typo nothing is highlighted, and Enter reports _Unknown command_.
A few commands such as `/heapdump` stay out of the menu until you type the full name
(see <DocLink page="commands" anchor="how-the-command-menu-matches-what-you-type">how the menu
matches</DocLink>). Type into the box and watch the menu and what Enter would do:

<Lesson />

If you send a command while Claude is still working, Claude Code queues it and runs it when the turn
ends. Some run at once, such as `/status`, `/tasks` and `/usage`. The menu above holds only
the commands this app has used and a few the docs use as examples; yours lists many more, and not
every command shows for every plan or platform.

Here are the ones you've met so far, grouped the way the docs walk through a session
(see <DocLink page="commands" anchor="commands-across-a-typical-workflow">commands across a typical
workflow</DocLink>):

<Met />

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminal.line}
	expect="While you type `/clera`, the menu highlights nothing but still lists `/clear`. Enter answers `Unknown command`, and nothing is cleared. Now type `/new` and stop before Enter: the menu highlights `/clear`, which it found through the alias."
	instead="If `/clera` highlights `/clear`, your Claude Code is older than v2.1.236, when these menu rules came in. `claude --version` tells you."
/>

<TryThis>

- Type `/undo`. Which command does Enter run?
- Tick “Claude is responding”, then try `/context` and `/status`. Which one waits for the turn to
  end?
- Send `please /compact`. Does Claude Code compact anything?

</TryThis>

Commands steer the session; prompts steer Claude. Put the command first, give it its arguments on
the same line, and when the menu highlights nothing, look for the typo before you press Enter.
