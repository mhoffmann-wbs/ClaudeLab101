<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

An MCP server gives Claude new tools: a timetable, a ticket system, a database. Claude Code reads
the server definitions from three scopes
(see <DocLink page="mcp" anchor="mcp-installation-scopes">installation scopes</DocLink>):
**local** (yours, this project only, in `~/.claude.json`), **project** (`.mcp.json` at the repo
root, checked in for the team) and **user** (yours, every project, also in `~/.claude.json`).
`claude mcp add` writes to local unless you pass `--scope`.

The `sleeper` team's `.mcp.json` names two servers: the starter's `timetable` server, which runs on
your machine, and a remote `tickets` server. A teammate also committed a `.claude/settings.json`
that approves `timetable`. Change the files and the switches, and see which servers load:

<Lesson />

- **Which definition.** The same name in two scopes connects once, from the higher scope: local,
  then project, then user. Claude Code takes the whole entry and merges no fields
  (see <DocLink page="mcp" anchor="scope-hierarchy-and-precedence">precedence</DocLink>).
- **Approval.** A repo you clone could start any program through `.mcp.json`, so an interactive
  session asks you before it uses a project server
  (see <DocLink page="mcp" anchor="project-scope">project scope</DocLink>).
  `enabledMcpjsonServers` and `enableAllProjectMcpServers` approve without asking, but a
  repo can't approve its own servers: until you trust the folder, these keys only count from your
  user file, managed settings and `--settings`
  (see <DocLink page="mcp" anchor="project-server-approvals-and-workspace-trust">approvals and
  trust</DocLink>). `claude -p` can't ask, so it loads them without asking.
- **Rejection.** `disabledMcpjsonServers` in any settings file, the checked-in one included, keeps a
  server out in every mode and beats every approval
  (see <DocLink page="settings-reference" anchor="disabledmcpjsonservers">disabledMcpjsonServers</DocLink>).
- **Variables.** `${VAR}` and `${VAR:-default}` work in `command`, `args`, `env`, `url` and
  `headers`, so the token stays out of the repo. A variable that isn't set and has no default stays
  as written, and Claude Code warns
  (see <DocLink page="mcp" anchor="environment-variable-expansion-in-mcp-json">variable
  expansion</DocLink>).

Each tool of a connected server reaches Claude as `mcp__<server>__<tool>`; that is also the name
permission rules use.

<TerminalTask
	start="claude mcp add --scope project timetable -- node tools/timetable-mcp.ts && claude --permission-mode default"
	prompt={terminalPrompt}
	expect="`claude mcp add` creates `.mcp.json` with a `timetable` entry. When the session starts, Claude Code asks whether to use the new project server: approve it. Claude then asks before calling `departures` from the `timetable` server, and after you allow it answers with `NT432 Zurich 21:40 → Rome 09:15`. `/mcp` lists `timetable` as connected with 2 tools."
	instead="If Claude Code didn't ask about the server, you approved it before (or answered with a rejection): run `claude mcp reset-project-choices` and start again. If `/mcp` shows it as failed, run `node tools/timetable-mcp.ts` yourself; it needs Node 22.18 or newer."
/>

<TryThis>

- Untick the trust dialog. Why does `timetable` ask now, although the project file approves it?
- Add `"disabledMcpjsonServers": ["tickets"]` to `.claude/settings.json`. What happens under
  `claude -p`, where nothing asks?
- Tick your local `tickets` entry. Which URL connects, does it ask, and what happens to the
  `Authorization` header?

</TryThis>

Look at the scope a server comes from before you look at its fields, and keep tokens in variables:
a checked-in `.mcp.json` names the servers, your own settings decide whether they run.
