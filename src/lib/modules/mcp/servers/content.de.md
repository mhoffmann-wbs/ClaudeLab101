<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Ein MCP-Server gibt Claude neue Tools: einen Fahrplan, ein Ticketsystem, eine Datenbank. Claude Code
liest die Serverdefinitionen aus drei Scopes
(siehe <DocLink page="mcp" anchor="mcp-installation-scopes">Installations-Scopes</DocLink>):
**local** (deiner, nur dieses Projekt, in `~/.claude.json`), **project** (`.mcp.json` im Wurzelordner
des Repos, für das Team eingecheckt) und **user** (deiner, alle Projekte, ebenfalls in
`~/.claude.json`). `claude mcp add` schreibt nach local, wenn du kein `--scope` angibst.

Die `.mcp.json` des `sleeper`-Teams nennt zwei Server: den `timetable`-Server des Starters, der auf
deinem Rechner läuft, und einen Remote-Server `tickets`. Eine Kollegin hat außerdem eine
`.claude/settings.json` eingecheckt, die `timetable` freigibt. Ändere die Dateien und die Schalter
und sieh, welche Server laden:

<Lesson />

- **Welche Definition.** Derselbe Name in zwei Scopes verbindet einmal, aus dem höheren Scope: local,
  dann project, dann user. Claude Code nimmt den ganzen Eintrag und führt keine Felder zusammen
  (siehe <DocLink page="mcp" anchor="scope-hierarchy-and-precedence">Rangfolge</DocLink>).
- **Freigabe.** Ein geklontes Repo könnte über `.mcp.json` jedes Programm starten, deshalb fragt dich
  eine interaktive Sitzung, bevor sie einen Projektserver nutzt
  (siehe <DocLink page="mcp" anchor="project-scope">Project-Scope</DocLink>).
  `enabledMcpjsonServers` und `enableAllProjectMcpServers` geben ohne Frage frei, aber ein Repo
  kann seine eigenen Server nicht freigeben: Bis du dem Ordner vertraust, zählen diese Schlüssel nur
  aus deiner User-Datei, verwalteten Einstellungen und `--settings`
  (siehe <DocLink page="mcp" anchor="project-server-approvals-and-workspace-trust">Freigaben und
  Vertrauen</DocLink>). `claude -p` kann nicht fragen und lädt sie deshalb ohne Frage.
- **Ablehnung.** `disabledMcpjsonServers` in irgendeiner Einstellungsdatei, auch der eingecheckten,
  hält einen Server in jedem Modus draußen und schlägt jede Freigabe
  (siehe <DocLink page="settings-reference" anchor="disabledmcpjsonservers">disabledMcpjsonServers</DocLink>).
- **Variablen.** `${VAR}` und `${VAR:-default}` gehen in `command`, `args`, `env`, `url` und
  `headers`, so bleibt das Token aus dem Repo. Eine Variable, die nicht gesetzt ist und keinen Default
  hat, bleibt wörtlich stehen, und Claude Code warnt
  (siehe <DocLink page="mcp" anchor="environment-variable-expansion-in-mcp-json">Variablen
  einsetzen</DocLink>).

Jedes Tool eines verbundenen Servers erreicht Claude als `mcp__<server>__<tool>`; unter diesem Namen
greifen auch Berechtigungsregeln.

<TerminalTask
	start="claude mcp add --scope project timetable -- node tools/timetable-mcp.ts && claude --permission-mode default"
	prompt={terminalPrompt}
	expect="`claude mcp add` legt `.mcp.json` mit einem Eintrag `timetable` an. Beim Start der Sitzung fragt Claude Code, ob es den neuen Projektserver nutzen soll: Gib ihn frei. Claude fragt dann, bevor es `departures` vom Server `timetable` aufruft, und antwortet nach deiner Erlaubnis mit `NT432 Zurich 21:40 → Rome 09:15`. `/mcp` zeigt `timetable` als verbunden mit 2 Tools."
	instead="Hat Claude Code nicht nach dem Server gefragt, hast du ihn schon früher freigegeben (oder abgelehnt): Führe `claude mcp reset-project-choices` aus und starte neu. Zeigt `/mcp` ihn als fehlgeschlagen, starte `node tools/timetable-mcp.ts` selbst; er braucht Node 22.18 oder neuer."
/>

<TryThis>

- Nimm den Haken beim Vertrauensdialog weg. Warum fragt `timetable` jetzt, obwohl die Projektdatei
  ihn freigibt?
- Ergänze `"disabledMcpjsonServers": ["tickets"]` in `.claude/settings.json`. Was passiert unter
  `claude -p`, wo nichts fragt?
- Setz den Haken bei deinem lokalen `tickets`-Eintrag. Welche URL verbindet, fragt er, und was wird
  aus dem `Authorization`-Header?

</TryThis>

Schau erst, aus welchem Scope ein Server kommt, dann auf seine Felder, und halte Tokens in Variablen:
Eine eingecheckte `.mcp.json` nennt die Server, deine eigenen Einstellungen entscheiden, ob sie laufen.
