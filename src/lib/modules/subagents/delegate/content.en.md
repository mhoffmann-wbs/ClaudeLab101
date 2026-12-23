<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Some work produces far more output than you'll ever read again: a search through logs, a long test
run, a pile of documentation. Done in your conversation, all of it stays in the context window. A
**subagent** does that work in a context window of its own and sends back only its report
(see <DocLink page="sub-agents" anchor="isolate-high-volume-operations">isolate high-volume
operations</DocLink>).

The `sleeper` repo has a month of booking logs in `logs/`, and group bookings on NT401 dropped in
March. The search for `NT401` alone returns about 146,000 tokens. Pick who does it, and what the task
asks to get back:

<Lesson />

- **Claude itself:** the whole grep output sits in your conversation. It is paid for once and then
  carried along, and it brings the next compaction closer.
- **A subagent with a summary:** your conversation gets the task Claude wrote and a report of a few
  hundred tokens. The 146,000 tokens fill the subagent's window instead, and they're gone when it ends.
- **A subagent with every failing line:** 430 lines come back, about 50 times the summary. A subagent
  saves only as much context as its report leaves out.

A subagent starts fresh
(see <DocLink page="sub-agents" anchor="what-loads-at-startup">what loads at startup</DocLink>). It
doesn't see your conversation, the files Claude has read or the skills you used. It gets its own
system prompt and the task Claude writes for it. `general-purpose` also loads your `CLAUDE.md` files
and a git status snapshot; the built-in `Explore` and `Plan` skip both, to stay fast. That rarely
hurts, since Claude still has your `CLAUDE.md` when it reads the report. A rule that must reach the
subagent belongs in your prompt, so that Claude puts it into the task.

`Explore` searches and reads but has no `Edit` or `Write`
(see <DocLink page="sub-agents" anchor="built-in-subagents">built-in subagents</DocLink>). A subagent
Claude starts from your conversation runs in the background, so you can keep typing; its report
arrives in a later turn, and if it needs a permission, the prompt shows up in your session
(see <DocLink page="sub-agents" anchor="run-subagents-in-foreground-or-background">foreground or
background</DocLink>). Its own requests still count toward your usage.

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude starts a subagent, usually `Explore`; the transcript shows the task Claude wrote for it, and a row for it appears below the input while it runs. When it is done, Claude reports that from 3 March every agency group request for NT401 goes to couchettes and fails with `No fare for couchette yet`. Then type `/context`: your conversation holds the report, not the log lines."
	instead="If Claude runs `grep` itself, say which subagent to use: “Use the Explore subagent to …”. If no subagent is available at all, `CLAUDE_CODE_DISABLE_EXPLORE_PLAN_AGENTS` may be set in your environment, or a deny rule names `Agent`."
/>

<TryThis>

- Switch the task to **every failing line**. How many more tokens reach your conversation?
- Compare `Explore` and `general-purpose`. Which one starts with `CLAUDE.md`, and why doesn't
  `Explore` miss it here?
- Pick **Claude itself**. Where does the grep output end up, and what does that mean for the rest of
  the session?

</TryThis>

Hand a subagent work whose output you won't need again, and ask for the answer, not the evidence
pile. If the subagent must know a rule, put it in your prompt.
