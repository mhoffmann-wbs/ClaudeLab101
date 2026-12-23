<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Du startest Claude Code, indem du `claude` in dem Ordner eingibst, an dem du arbeiten willst. Dieser
Ordner wird das **Arbeitsverzeichnis** der Sitzung: Claude darf alles darin lesen und fragt, bevor
es darüber hinausgreift. Wenn du Claude Code zum ersten Mal in einem Ordner startest, fragt es, ob
du dem Ordner vertraust. Danach erscheint die Eingabezeile, darüber die Version, das Modell und das
Arbeitsverzeichnis
(siehe <DocLink page="quickstart" anchor="step-2-start-your-first-session">die erste Sitzung starten</DocLink>).

Du gibst eine Aufgabe ein, und Claude arbeitet sie in einer Schleife ab: Es sammelt Kontext,
handelt und prüft das Ergebnis
(siehe <DocLink page="how-claude-code-works" anchor="the-agentic-loop">die agentische Schleife</DocLink>).
Jeder Schritt ist ein **Tool-Aufruf**: ein Tool wie `Read`, `Edit` oder `Bash` und seine Eingabe,
etwa die Datei, die gelesen, oder der Befehl, der ausgeführt werden soll. Unten steht jeder Aufruf
so, wie eine Berechtigungsregel ihn benennt, `Read(src/cabins.ts)` oder `Bash(npm test)`; Regeln in
dieser Form schreibst du in Kapitel 3. In der Sitzung öffnet `Ctrl+O` die Transkript-Ansicht, die
die Tool-Aufrufe im Detail zeigt.

Welche Aufrufe von selbst laufen und welche dich fragen, hängt vom **Berechtigungsmodus** ab. Seit
v2.1.283 startet eine interaktive Sitzung im Modus `auto`, in dem ein Klassifikator-Modell die
meisten Aufrufe an deiner Stelle prüft. Die Terminal-Aufgaben dieser App starten stattdessen mit
`--permission-mode default`, damit Claude Code dich an denselben Stellen fragt wie im Text. Die
Statusleiste nennt diesen Modus Manual.

Hier ist eine erste Sitzung im Repo `sleeper`, ohne eigene Einstellungen. Wähl einen Prompt und
sieh dir die Aufrufe an, die Claude dafür macht:

<Lesson />

Die beiden Prompts folgen der Tabelle in der Doku
zum <DocLink page="permissions" anchor="permission-system">Berechtigungssystem</DocLink>:

- **Lesen läuft.** `Read` liest Dateien im Arbeitsverzeichnis ohne Nachfrage. Der erste Prompt
  liest nur, also fragt dich dort nichts.
- **Befehle fragen, außer reinen Lesebefehlen.** `ls`, `cat`, `grep`, `find`, `git log` und
  `git diff` stehen auf der eingebauten Liste
  der <DocLink page="permissions" anchor="read-only-commands">Nur-Lese-Befehle</DocLink> und laufen.
  `npm test` steht nicht darauf, also fragt Claude Code.
- **Änderungen fragen.** Eine neue oder geänderte Datei im Repo wartet auf deine Antwort.
- **Webzugriffe fragen.** `WebFetch` fragt, außer bei ein paar vorab freigegebenen Doku-Seiten.

Unter macOS und Linux sucht Claude mit `find` und `grep` über das Bash-Tool. Darum sind die Suchen
oben Aufrufe wie `Bash(find …)` und `Bash(grep …)`; ein eigenes Such-Tool gibt es dort nicht
(siehe <DocLink page="tools-reference" anchor="glob-tool-behavior">Verhalten des Glob-Tools</DocLink>).

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Wenn du Claude Code in diesem Ordner noch nicht benutzt hast, fragt es zuerst, ob du ihm vertraust. Dann zeigt die Statusleiste `⏸ manual mode on`. Claude liest Dateien wie `README.md` und `package.json` ohne Nachfrage und fasst das Projekt zusammen. Wenn es `npm test` ausführen will, hält Claude Code an und fragt: **Bash command**, der Befehl und **Do you want to proceed?** Wähl **Yes**. Die Tests laufen durch, nur `upgrade.test.ts` schlägt ab und zu fehl, mit Absicht."
	instead="Wenn `npm test` ohne Nachfrage läuft, sieh auf die Statusleiste: Ohne `--permission-mode default` startet die Sitzung im Auto-Modus, und der Klassifikator gibt den Aufruf frei. Zeigt die Statusleiste `manual mode on`, deckt eine Allow-Regel in deiner eigenen `~/.claude/settings.json` `npm test` ab. Gib `/permissions` ein, um zu sehen, welche."
/>

<TryThis>

- Gib `Read(.env)` als eigenen Aufruf ein. Er läuft. Warum, und was würde ihn stoppen?
- Vergleiche `find src -name "*.ts"` mit `find src -name *.ts`. Warum fragt der zweite?
- Probier `Read(~/.ssh/config)` und `cat ../notes.md`. Was haben die beiden gemeinsam?
- `git log` läuft, `git commit -m "Count places"` fragt. Worin liegt der Unterschied?

</TryThis>

Im Manual-Modus ohne Regeln darf Claude sich im Repo frei umsehen, aber jede Änderung und jeder
Befehl, der nicht nur liest, wartet auf dich. Lies jeden Aufruf, bevor du antwortest: Tool und
Eingabe sagen dir genau, was passieren wird. Das nächste Modul behandelt deine Antworten auf diese
Nachfragen.
