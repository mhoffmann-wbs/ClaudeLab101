<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Sobald ein Server verbunden ist, erreicht jedes seiner Tools Claude als `mcp__<server>__<tool>`, und
Berechtigungsregeln benutzen denselben Namen
(siehe <DocLink page="permissions" anchor="mcp">MCP-Regeln</DocLink>): `mcp__timetable` oder
`mcp__timetable__*` deckt jedes Tool des Servers `timetable` ab, `mcp__tickets__search` ein einzelnes.
Ohne Regel fragt ein MCP-Aufruf wie jedes andere Tool, das etwas ändert.

Das `sleeper`-Projekt lässt den Fahrplan frei laufen, lässt Claude Tickets suchen und hält es davon
ab, Gruppenbuchungen zu stornieren. Der Autor des `tickets`-Servers hat `refund` als Tool markiert,
das ein Mensch freigeben muss. Ändere die Regeln und den Modus:

<Lesson />

- **Allow-Regeln nehmen keine Klammern.** Eine Allow-Regel nennt einen Server oder ein Tool; mit
  einem Specifier wie `(booking:SLP-*)` überspringt Claude Code sie beim Laden, weil ein
  Parameterwert einen Aufruf nicht als sicher ausweist.
- **Globs in Allow-Regeln brauchen einen Server.** `mcp__tickets__*` und `mcp__tickets__get_*`
  funktionieren; eine Allow-Regel wie `mcp__*` gibt nichts frei. Als Deny-Regel sperrt `mcp__*` jedes
  MCP-Tool (siehe <DocLink page="permissions" anchor="tool-name-wildcards">Wildcards im
  Tool-Namen</DocLink>). Eine Deny-Regel, die ein ganzes Tool nennt, nimmt es außerdem aus Claudes
  Kontext, Claude versucht es also gar nicht erst.
- **Parameter in Deny und Ask.** `mcp__tickets__cancel(booking:GRP-*)` stoppt die Aufrufe, deren
  `booking` mit `GRP-` beginnt, in jeder Groß- und Kleinschreibung. Sie muss genau ein Tool nennen,
  keinen Server und kein Muster
  (siehe <DocLink page="permissions" anchor="match-a-parameter-on-an-mcp-tool">Parameter
  abgleichen</DocLink>; das braucht Claude Code v2.1.352 oder neuer).
- **Ein Tool, das keine Regel freigibt.** Ein Server kann ein Tool mit
  `_meta["anthropic/requiresUserInteraction"]` markieren. Dann fragt Claude Code bei jedem Aufruf,
  auch mit Allow-Regel und in `bypassPermissions`; in `dontAsk` oder in einem `claude -p`-Lauf, in dem
  niemand antwortet, lehnt es den Aufruf ab
  (siehe <DocLink page="mcp" anchor="require-approval-for-a-specific-tool">Freigabe
  verlangen</DocLink>).

Im Terminal lädt `--mcp-config` Server aus einer Datei und `--strict-mcp-config` nur diese, so läuft
die Aufgabe gleich, ob du den Fahrplan-Server vorher hinzugefügt hast oder nicht
(siehe <DocLink page="cli-reference" anchor="cli-flags">CLI-Flags</DocLink>).

<TerminalTask
	start="claude --strict-mcp-config --mcp-config lab/mcp.json --settings lab/mcp-permissions.json --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude ruft `departures` vom Server `timetable` ohne Frage auf (`lab/mcp-permissions.json` erlaubt `mcp__timetable__departures`) und nennt `NT401 Hamburg 20:14 → Vienna 09:32 (+1)`. `route` ruft es nie auf: Die Deny-Regel hat das Tool aus seinem Kontext genommen. Für die Strecke liest es stattdessen `src/routes.ts` und antwortet 1160 km; eine Datei im Projekt zu lesen braucht keine Freigabe."
	instead="Fragt Claude vor `departures`, prüfe, dass du im Starter-Repo mit `--settings lab/mcp-permissions.json` gestartet hast. Fehlt der Fahrplan-Server, zeigt `/mcp` den Grund; der Server braucht Node 22.18 oder neuer."
/>

<TryThis>

- Ergänze `"mcp__tickets__cancel(booking:SLP-*)"` in der Allow-Liste. Läuft das Stornieren von
  `SLP-2041` jetzt?
- Ersetze `"mcp__tickets__search"` durch `"mcp__*"`. Was passiert mit der Suche? Und mit
  `"mcp__tickets__*"`: Welche Tickets-Aufrufe laufen dann immer noch nicht?
- Schalte auf `bypassPermissions`, dann auf `dontAsk`. Was passiert jeweils mit der Erstattung?

</TryThis>

Gib ganze Server oder einzelne Tools per Namen frei, sperre die riskanten Werte mit Deny-Regeln auf
den Parameter eines Tools und überlass bei einem Zustimmungsschritt dem Server das letzte Wort: Sein
Autor kann Claude Code jedes Mal fragen lassen.
