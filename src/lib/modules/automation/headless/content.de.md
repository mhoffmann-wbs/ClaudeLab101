<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalCommand } from './examples.ts';
</script>

`claude -p "…"` führt einen Prompt ohne die interaktive Oberfläche aus und gibt die Antwort aus.
So kann ein Skript, ein Cronjob oder ein CI-Schritt Claude aufrufen. An diesem Terminal sitzt
niemand, also kann niemand eine Berechtigungsrückfrage beantworten, und ein Aufruf, der fragen
würde, wird abgelehnt. Was laufen darf, legst du vorher fest.

Jede Nacht führt der Job von `sleeper` die Tests aus und schreibt eine einzeilige Zusammenfassung
nach `logs/test-summary.txt`. Claudes drei Aufrufe bleiben gleich. Ändere die Befehlszeile und sieh,
was läuft und was der Job ausgibt:

<Lesson />

- **Ein `-p`-Lauf startet im manuellen Modus.** Ohne `--permission-mode` und ohne `defaultMode` in
  einer Einstellungsdatei startet `claude -p` in `default`, nicht im Auto-Modus wie eine Sitzung im
  Terminal. Ein Aufruf, der eine Freigabe braucht, wird abgelehnt, außer eine allow-Regel erlaubt
  ihn; Aufrufe, die keine brauchen, wie `git log`, laufen trotzdem
  (siehe <DocLink page="permission-modes" anchor="which-mode-a-non-interactive-run-starts-in">in
  welchem Modus ein nicht interaktiver Lauf startet</DocLink>).
- **`--allowedTools` fügt allow-Regeln für diesen Lauf hinzu.** Sie folgen der Syntax der
  Berechtigungsregeln, als mehrere Argumente oder durch Kommas getrennt:
  `"Bash(npm test)" "Edit(logs/**)"`. Eine Dateiregel fürs Schreiben ist eine `Edit`-Regel;
  `Write(logs/**)` wird angenommen, passt aber nie
  (siehe <DocLink page="headless" anchor="auto-approve-tools">Tools automatisch genehmigen</DocLink>
  und <DocLink page="permissions" anchor="read-and-edit">Read und Edit</DocLink>). Ein
  `--permission-mode` setzt stattdessen eine Grundlinie: `acceptEdits` schreibt Dateien, `dontAsk`
  lehnt ab, was fragen würde
  (siehe <DocLink page="permission-modes" anchor="allow-only-pre-approved-tools-with-dontask-mode">dontAsk</DocLink>).
- **Eine Ablehnung lässt den Lauf nicht scheitern.** Claude arbeitet darum herum, und der Lauf
  endet trotzdem mit `0`. Mit `--output-format json` bekommst du ein Objekt: die Antwort in
  `result`, `is_error` und jeden abgelehnten Aufruf in `permission_denials`. Prüf im Skript diese
  Felder, statt den Text zu lesen
  (siehe <DocLink page="headless" anchor="get-structured-output">strukturierte Ausgabe</DocLink>).
- **`-p` lädt das Setup des Repositorys ohne Rückfrage.** Es liest `CLAUDE.md`, führt die Hooks aus
  und verbindet die Server aus `.mcp.json`, auch in einem Ordner, dem du nie vertraut hast. `--bare`
  überspringt sie, wendet die Berechtigungsregeln der Einstellungsdateien weiter an und braucht
  `ANTHROPIC_API_KEY` statt deines Abo-Logins
  (siehe <DocLink page="headless" anchor="start-faster-with-bare-mode">Bare-Modus</DocLink>).

Führ den Befehl des Jobs in deiner Shell im Starter-Repo aus:

<TerminalTask
command={terminalCommand}
expect="Nach einer Weile gibt der Lauf ein JSON-Objekt aus. `result` sagt, dass alle Tests durchlaufen, Claude aber `logs/test-summary.txt` nicht schreiben konnte, und `permission_denials` nennt ein `Write` mit diesem `file_path`. `is_error` ist `false`, und `echo $?` gibt `0` aus. Führ ihn noch einmal mit `'Edit(logs/**)'` nach `'Bash(npm test)'` aus: `permission_denials` ist leer, und `cat logs/test-summary.txt` zeigt die Zusammenfassung."
instead="Wenn die Ausgabe sagt, dass du nicht angemeldet bist, starte `claude` einmal interaktiv und melde dich an. Wenn Claude eine Frage stellt, statt zu arbeiten, prüf, ob `-p` vor dem Prompt steht. Lösch danach `logs/test-summary.txt`."
/>

<TryThis>

- Füg `"Write(logs/**)"` zu `--allowedTools` hinzu. Wird die Zusammenfassung geschrieben? Welche
  Regel funktioniert?
- Ersetz `--allowedTools "Bash(npm test)"` durch `--permission-mode acceptEdits`. Welcher Aufruf
  läuft jetzt, welcher nicht? Setz dann `--permission-mode dontAsk` vor das ursprüngliche
  `--allowedTools`. Ändert sich für diesen Job etwas?
- Füg `--bare` hinzu. Was überspringt der Lauf, was gilt weiter, und welches Login braucht er?

</TryThis>

In einem `-p`-Lauf beantwortet niemand Rückfragen, also leg mit `--allowedTools` oder einem Modus
fest, was der Job darf. Lies in der JSON-Ausgabe `permission_denials`, und nimm `--bare`, wenn der
Job das Setup des Repositorys nicht braucht.
