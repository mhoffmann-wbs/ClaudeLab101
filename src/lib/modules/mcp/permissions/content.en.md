<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Once a server connects, each of its tools reaches Claude as `mcp__<server>__<tool>`, and permission
rules use the same name (see <DocLink page="permissions" anchor="mcp">MCP rules</DocLink>):
`mcp__timetable` or `mcp__timetable__*` covers every tool of the `timetable` server,
`mcp__tickets__search` one tool. Without a rule, an MCP call asks like any other tool that changes
something.

The `sleeper` project lets the timetable run freely, lets Claude search tickets, and keeps it away
from cancelling group bookings. The `tickets` server's author marked `refund` as a tool a person
has to approve. Change the rules and the mode:

<Lesson />

- **Allow rules take no parentheses.** An allow rule names a server or a tool; with a specifier
  such as `(booking:SLP-*)` Claude Code skips it at load, because a parameter value can't prove a
  call safe.
- **Globs in allow rules need a server.** `mcp__tickets__*` and `mcp__tickets__get_*` work; an
  allow rule like `mcp__*` approves nothing. As a deny rule, `mcp__*` blocks every MCP tool
  (see <DocLink page="permissions" anchor="tool-name-wildcards">tool name wildcards</DocLink>).
  A deny rule that names a whole tool also removes it from Claude's context, so Claude never tries
  it.
- **Parameters in deny and ask.** `mcp__tickets__cancel(booking:GRP-*)` stops the calls whose
  `booking` starts with `GRP-`, in any letter case. It must name one tool, not a server or a
  pattern (see <DocLink page="permissions" anchor="match-a-parameter-on-an-mcp-tool">match a
  parameter</DocLink>; it needs Claude Code v2.1.352 or later).
- **A tool no rule approves.** A server can mark a tool with
  `_meta["anthropic/requiresUserInteraction"]`. Then Claude Code asks on every call, even under an
  allow rule and in `bypassPermissions`; in `dontAsk` or a `claude -p` run with nobody to answer, it
  refuses the call (see <DocLink page="mcp" anchor="require-approval-for-a-specific-tool">require
  approval</DocLink>).

In the terminal, `--mcp-config` loads servers from a file and `--strict-mcp-config` loads only
those, so the task runs the same whether or not you added the timetable server before
(see <DocLink page="cli-reference" anchor="cli-flags">CLI flags</DocLink>).

<TerminalTask
	start="claude --strict-mcp-config --mcp-config lab/mcp.json --settings lab/mcp-permissions.json --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude calls `departures` from the `timetable` server without asking (`lab/mcp-permissions.json` allows `mcp__timetable__departures`) and lists `NT401 Hamburg 20:14 → Vienna 09:32 (+1)`. It never calls `route`: the deny rule took the tool out of its context. For the distance it reads `src/routes.ts` instead and answers 1160 km; reading a file in the project needs no approval."
	instead="If Claude asks before `departures`, check that you started in the starter repo with `--settings lab/mcp-permissions.json`. If the timetable server isn't there, `/mcp` shows why; the server needs Node 22.18 or newer."
/>

<TryThis>

- Add `"mcp__tickets__cancel(booking:SLP-*)"` to the allow list. Does cancelling `SLP-2041` run
  now?
- Replace `"mcp__tickets__search"` with `"mcp__*"`. What happens to the search? And with
  `"mcp__tickets__*"`: which tickets calls still don't run?
- Switch to `bypassPermissions`, then to `dontAsk`. What happens to the refund each time?

</TryThis>

Allow whole servers or single tools by name, block the risky values with deny rules on one tool's
parameter, and leave the last word on a consent step to the server: its author can make Claude Code
ask every time.
