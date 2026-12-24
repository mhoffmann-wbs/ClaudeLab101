<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Dein Setup in `sleeper` liegt an zwei Orten. Das Repository enthält die Dateien des Teams:
`CLAUDE.md`, `.claude/settings.json`, Regeln, Skills, Agenten und `.mcp.json`. Dein Home-Verzeichnis
enthält, was für dich in jedem Projekt gilt. Dein Team bekommt genau das, was du committest, und die
Doku sagt, welche Dateien das sein sollten: die Dateireferenz auf
der Seite <DocLink page="claude-directory" anchor="file-reference">Erkunden Sie das .claude-Verzeichnis</DocLink> hat eine Spalte Commit.

Zwei deiner Dateien liegen im Repository, gehören aber nur dir: `.claude/settings.local.json` mit
deinen gespeicherten Freigaben und eine `CLAUDE.local.md`, die du selbst geschrieben hast. Ändere
die `.gitignore` und sieh, was `git add -A` mitnehmen würde:

<Lesson />

- **Committe die Dateien des Teams.** `CLAUDE.md`, `.claude/settings.json`, `.claude/rules/`, Skills,
  Agenten und `.mcp.json` erreichen jemanden im Team nur über einen Commit. Im Klon gelten die
  Einstellungen, wobei ihre allow-Regeln warten, bis die Person dem Ordner vertraut, und jeder Server
  aus `.mcp.json` fragt zuerst nach Freigabe
  (siehe <DocLink page="settings" anchor="share-settings-with-your-team">Einstellungen mit dem Team
  teilen</DocLink> und <DocLink page="mcp" anchor="project-scope">Projekt-Scope</DocLink>).
- **Die lokale Einstellungsdatei hält sich selbst heraus, wenn Claude Code sie angelegt hat.** Wenn
  Claude Code `.claude/settings.local.json` zum ersten Mal in einem Repository schreibt, das sie
  noch nicht ignoriert, trägt es `**/.claude/settings.local.json` in deine globale
  Git-Excludes-Datei ein. Eine Datei, die du von Hand angelegt hast, bekommt diese Zeile nicht: Trag
  sie selbst in die `.gitignore` ein
  (siehe <DocLink page="settings" anchor="keep-personal-settings-out-of-a-repository">persönliche
  Einstellungen aus einem Repository heraushalten</DocLink>).
- **`CLAUDE.local.md` tut das nie.** Du legst sie von Hand an und trägst sie selbst in die
  `.gitignore` ein. Committet lädt sie bei allen als ihre eigenen privaten Anweisungen
  (siehe <DocLink page="claude-directory" anchor="what’s-not-shown">was nicht angezeigt wird</DocLink>).
- **Dein Home-Verzeichnis bleibt deins.** `~/.claude/`, die MCP-Server in `~/.claude.json` und was
  Claude im Auto-Memory gespeichert hat, kommen nie ins Repository, egal was in der `.gitignore`
  steht. Was das Team wissen soll, gehört in die `CLAUDE.md` oder eine Regel.

Leg von Hand eine `CLAUDE.local.md` an und frag dann Claude, was ein Commit mitnehmen würde:

<TerminalTask
	start="echo 'Use booking GRP-4711 for manual tests.' > CLAUDE.local.md && claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude führt `git status --short --ignored` ohne Rückfrage aus, weil der Befehl nur liest, und findet `?? CLAUDE.local.md` unter den ungetrackten Dateien. `git check-ignore -v CLAUDE.local.md` gibt nichts aus, also würde ein Commit sie mitnehmen. Claude trägt `CLAUDE.local.md` in die `.gitignore` ein und fragt vor der Änderung. Danach nennt `git check-ignore -v CLAUDE.local.md` diese Zeile der `.gitignore`. Hat eine frühere Aufgabe eine `.claude/settings.local.json` hinterlassen, nennt `git check-ignore -v` dafür deine globale Excludes-Datei und `**/.claude/settings.local.json`."
	instead="Wenn Claude nur erklärt, bitte es, die beiden Befehle auszuführen. Zum Rückgängigmachen lösch `CLAUDE.local.md` und die Zeile in der `.gitignore`."
/>

<TryThis>

- Wähl das Kästchen ab: Du hast `.claude/settings.local.json` von Hand angelegt. Was macht ein Klon
  im Team damit, und welche Zeile hält die Datei heraus? Setz das Kästchen mit dieser Zeile
  wieder: Fasst Claude Code deine Excludes-Datei dann noch an?
- Jemand trägt `.claude/` in die `.gitignore` ein, um persönliche Dateien herauszuhalten. Welche
  Dateien fehlen deinem Team dann? Probier `.claude/*` mit `!.claude/settings.json` darunter, dann
  `.claude/` mit derselben `!`-Zeile. Warum holt nur die erste Variante `settings.json` zurück?
- Dein Claude hat im Auto-Memory gespeichert, dass Gruppenbuchungen den Gruppentarif bekommen. Weiß
  das Claude bei den anderen im Team? Wohin müsste die Notiz?

</TryThis>

Das Repo trägt das Setup des Teams, und der Commit entscheidet, was ankommt. Halt die zwei
persönlichen Dateien im Repo aus ihm heraus: Die lokale Einstellungsdatei, die Claude Code schreibt,
ignoriert es selbst, und `CLAUDE.local.md` braucht eine Zeile in der `.gitignore` von dir.
