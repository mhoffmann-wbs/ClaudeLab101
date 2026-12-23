<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

A hook answers with its **exit code** and what it prints. Claude Code reads three kinds of result
(see <DocLink page="hooks" anchor="exit-code-output">exit code output</DocLink>):

- **Exit 0** is success. If stdout holds one JSON object, its fields apply; plain text is fine too.
- **Exit 2** is a blocking error. On an event that can block, the action stops, and your stderr is
  the reason.
- **Any other exit code**, or JSON that doesn't parse, is a non-blocking error. You see a
  "hook failed" notice and the action goes ahead.

A `PreToolUse` hook can also decide with JSON: `permissionDecision` set to `allow`, `ask` or `deny`
(see <DocLink page="hooks" anchor="pretooluse-decision-control">PreToolUse decision control</DocLink>).
But it doesn't replace your permission rules: a deny rule refuses and an ask rule asks, whatever the
hook says, and a hook that blocks stops the call before any rule is checked
(see <DocLink page="permissions" anchor="precedence-among-rules-hooks-and-mods">rules, hooks and
mods</DocLink>).

Here the project allows `npm test`, asks before `npm run db:migrate` and denies reading `.env`. One
`PreToolUse` hook on `Bash|Read` gives one of ten replies. Pick a reply to see how Claude Code reads
it.

<Lesson />

What the matrix shows:

- **Exit 1 changes nothing.** The call goes ahead as if there were no hook. A hook meant to enforce
  something has to exit 2: a script that crashes with exit 1 lets the call through.
- **Exit 2 wins over the JSON.** Even `"permissionDecision": "allow"` doesn't let a call through when
  the hook exits 2. With exit 1, valid JSON decides on its own and the exit code is ignored.
- **A hook's allow skips only the prompt.** `git push origin main`, which no rule covers, runs
  without asking. `npm run db:migrate` still asks, because of its ask rule, and `.env` stays
  refused, because of its deny rule.
- **A hook's ask** turns even `npm test`, which an allow rule covers, into a prompt.
- **`additionalContext`** decides nothing. The text goes to Claude next to the call.

Exit 2 means something different on each event
(see <DocLink page="hooks" anchor="exit-code-2-behavior-per-event">exit code 2 per event</DocLink>).
On `PostToolUse` the tool has already run, so Claude only gets your stderr. On `Stop` it keeps Claude
working, and on `SessionStart` only you see the message.

<TerminalTask
	start="HOOK_REPLY=allow claude --settings lab/exit-codes.json --permission-mode default"
	prompt={task.prompt}
	expect="`.claude/hooks/reply.ts` answers `allow` to every call. `npm run seatmap 3` runs without a prompt, although no rule allows it. Then Claude Code asks before `npm run db:migrate`: the ask rule holds over the hook's allow. Answer No."
	instead="If the seat map asks you too, the hook didn't run: check `/hooks`, and start `claude` from the repo root so `$CLAUDE_PROJECT_DIR` points at it. To try another reply, quit and start again with `HOOK_REPLY=block`, `ask`, `deny` or `fail`."
/>

<TryThis>

- Which two replies let `git push origin main` run without a prompt? Why does the exit code differ?
- Why does `Read(.env)` stay refused in every row?
- A hook can also rewrite the call with `updatedInput`. If it turns `git push origin main` into
  `npm test`, what do the rules decide, and why?

</TryThis>

Use exit 2 when a hook has to stop something. Use JSON when it should answer more precisely: ask,
allow, or add context. Hard limits still belong in deny rules, which no hook can lift.
