<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Claude beginnt jede Sitzung ohne Erinnerung an die letzte. Was es jedes Mal wissen soll, etwa den
Testbefehl, die Konventionen und die Fallstricke in deinem Code, gehört in eine Datei `CLAUDE.md`.
Claude Code liest sie zu Beginn in den Kontext. Du schreibst sie in normalem Markdown, und Claude
behandelt sie als Anweisungen, nicht als erzwungene Konfiguration. Eine Deny-Regel in deinen
Einstellungen stoppt einen Aufruf. Ein „niemals“ in `CLAUDE.md` ist eine Bitte, der Claude umso
besser folgt, je konkreter sie ist.

Für so eine Datei gibt es vier Orte, von breit nach eng
(siehe <DocLink page="memory" anchor="choose-where-to-put-claude-md-files">wohin CLAUDE.md-Dateien
gehören</DocLink>): die verwaltete Datei deiner Organisation, deine eigene `~/.claude/CLAUDE.md` für
alle Projekte, die `CLAUDE.md` des Projekts (oder `.claude/CLAUDE.md`), die du fürs Team eincheckst,
und daneben `CLAUDE.local.md` für deine persönlichen Notizen zu diesem Projekt. Anders als
Einstellungen überschreiben sich diese Dateien nicht. Claude Code legt sie alle in den Kontext, die
breiteste zuerst.

Wo du startest, spielt eine Rolle. Beim Start lädt Claude Code die Dateien im Startverzeichnis und in
jedem Verzeichnis darüber. Dateien in Unterordnern warten, bis Claude eine andere Datei in diesem
Ordner liest, schreibt oder bearbeitet
(siehe <DocLink page="memory" anchor="how-claude-md-files-load">wie CLAUDE.md-Dateien laden</DocLink>).
Das Repo `sleeper` hat oben eine `CLAUDE.md` und eine zweite in `migrations/`. Daneben liegen eine
Benutzer- und eine lokale Datei, wie du sie haben könntest. (Den Ordner `.claude/rules/` des Repos
lässt die Ansicht weg; um ihn geht es im nächsten Modul.) Starte eine Sitzung und lass Claude
arbeiten.

<Lesson />

Was die Zeitleiste zeigt:

- **Drei Dateien beim Start.** Deine Benutzerdatei kommt zuerst, dann die Projektdatei, dann deine
  lokalen Notizen. Innerhalb eines Verzeichnisses kommt `CLAUDE.local.md` nach `CLAUDE.md`, deine
  persönlichen Notizen liest Claude dort also zuletzt.
- **`migrations/CLAUDE.md` wartet.** `src/fares.ts` zu lesen lädt nichts Neues.
  `migrations/002_bookings.sql` zu lesen oder eine neue Migration zu schreiben lädt sie, einmal pro
  Sitzung. Regeln für einen Ordner gehören in diesen Ordner: Sie kosten nur Kontext, wenn Claude dort
  arbeitet.
- **Der HTML-Kommentar ist weg.** Claude Code entfernt HTML-Kommentare auf Blockebene, bevor der
  Text Claude erreicht. Sie sind Notizen für die Menschen, die die Datei bearbeiten.

Halte jede Datei kurz und konkret. Die Dokumentation empfiehlt unter 200 Zeilen pro Datei, und eine
Anweisung, die sich prüfen lässt („Preise sind ganzzahlige Cent“), wirkt besser als eine vage
(„Schreib sauberen Code“)
(siehe <DocLink page="memory" anchor="write-effective-instructions">wirksame Anweisungen
schreiben</DocLink>). Zwei Befehle helfen. `/init` sieht sich deinen Code an und schreibt eine erste
`CLAUDE.md`, oder schlägt Verbesserungen vor, wenn es schon eine gibt. `/memory` listet deine
Anweisungsdateien und öffnet eine davon in deinem Editor
(siehe <DocLink page="memory" anchor="view-and-edit-with-/memory">mit /memory ansehen und
bearbeiten</DocLink>). Welche Dateien eine Sitzung bisher geladen hat, zeigt `/context all` unter
**Memory files**.

Starte Claude Code im Ordner `sleeper` und führ zuerst `/context all` aus. Unter **Memory files**
stehen `CLAUDE.md` und `.claude/rules/testing.md` (eine Regel, siehe das nächste Modul), dazu deine
eigene `~/.claude/CLAUDE.md`, falls du eine hast. Schick dann den Prompt.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude liest die Datei und antwortet `bookings`. Führ `/context all` noch einmal aus: Unter **Memory files** steht jetzt auch `migrations/CLAUDE.md`. Eine Datei in `migrations/` zu lesen hat sie geladen."
	instead="Fehlt `migrations/CLAUDE.md`, prüf, ob Claude eine Datei in `migrations/` gelesen und nicht nur mit `grep` durchsucht hat. Bitte es, die Datei mit dem Read-Tool zu öffnen. Steht nicht einmal `CLAUDE.md` da, hast du nicht im Ordner `sleeper` gestartet."
/>

<TryThis>

- Starte in `sleeper/migrations/`. Welche Dateien laden jetzt beim Start, und welche kommt zuletzt?
- Lass Claude in einer neuen Sitzung `migrations/CLAUDE.md` selbst lesen. Lädt sie als
  Anweisungsdatei?
- Welche der vier Dateien bekommt jemand aus deinem Team, der das Repo klont?

</TryThis>

Leg jede Anweisung dort ab, wo ihr Geltungsbereich passt: Team-Wissen in die eingecheckte
`CLAUDE.md`, Ordnerspezifisches in diesen Ordner, deine persönlichen Gewohnheiten in
`~/.claude/CLAUDE.md` oder `CLAUDE.local.md`. Alle zusammen landen im Kontext, also kostet jede
Zeile etwas in jeder Sitzung, die sie lädt.
