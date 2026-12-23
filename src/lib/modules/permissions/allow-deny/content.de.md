<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Bevor Claude Code einen Shell-Befehl ausführt, eine Datei ändert oder eine Seite abruft, prüft es den
Aufruf gegen deine Berechtigungsregeln. Jede Regel steht in einer von drei Listen einer
Einstellungsdatei: **allow** führt den Aufruf ohne Nachfrage aus, **ask** zeigt dir vorher eine
Nachfrage, **deny** lehnt ihn ab. Passt keine Regel, entscheidet der Berechtigungsmodus; im
Standardmodus heißt das: Claude Code fragt dich.

Die Reihenfolge ist fest: erst deny, dann ask, dann allow. Die erste Liste mit einer passenden Regel
entscheidet, und wie genau eine Regel ist, spielt keine Rolle. Eine Allow-Regel kann also nie eine
Ausnahme aus einer Deny-Regel herausschneiden, so steht es auch in der Dokumentation unter dem
Stichwort <DocLink page="permissions" anchor="manage-permissions">Berechtigungen verwalten</DocLink>.

Das Nachtzug-Repo `sleeper` hat diese Projekteinstellungen. Claude darf npm-Skripte ausführen und
committen, Datenbank-Migrationen brauchen dein OK, und pushen oder `.env` lesen ist tabu. Darunter
stehen Aufrufe, die Claude bei der Arbeit am Tarif-Code machen könnte. Ändere die Regeln oder
wechsle den Modus und sieh zu, wie sich die Entscheidungen ändern.

<Lesson />

Ein paar davon lohnen einen zweiten Blick:

- `npm run test` läuft, aber `npm test` fragt. Eine Regel prüft den Befehlstext, und
  `Bash(npm run *)` deckt nur Befehle ab, die mit `npm run` beginnen. Setz den `*` hinter den Teil,
  der bestimmt, was das Programm tut (siehe die
  Doku zu <DocLink page="permissions" anchor="wildcard-patterns">Platzhaltermustern</DocLink>).
- `npm run db:migrate` fragt, obwohl `Bash(npm run *)` es erlauben würde: ask kommt vor allow.
- `npm run test && git push` wird als Ganzes abgelehnt. Claude Code zerlegt einen zusammengesetzten
  Befehl an `&&`, `;`, `|` und Verwandten (siehe die Doku zu
  zusammengesetzten <DocLink page="permissions" anchor="compound-commands">Befehlen</DocLink>). Eine
  Deny- oder Ask-Regel greift, wenn irgendein Teil passt; für allow muss jeder Teil erlaubt sein.
- `git -C . push` fragt nur. Das ist ein Push in anderer Schreibweise, und `Bash(git push *)` passt
  nicht auf diesen Text. Bash-Regeln lenken, was Claude normalerweise tut; eine Sicherheitsgrenze
  sind sie nicht.
- `git status` läuft, obwohl keine Regel es erwähnt: Es gehört zu den eingebauten reinen
  Lesebefehlen.

<TerminalTask
	start="claude --permission-mode default --settings lab/allow-deny.json"
	prompt={task.prompt}
	expect="Claude führt die Tests ohne Nachfrage aus, wenn es `npm run test` verwendet. Versucht es `git push`, lehnt Claude Code den Befehl ab, und Claude sagt dir, dass es nicht pushen darf."
	instead="Führt Claude `npm test` aus, bekommst du eine Nachfrage: Das ist der Unterschied im Befehlstext von oben. Antworte mit **No**, oder nimm `Bash(npm test)` in die Allow-Liste von `lab/allow-deny.json` auf und starte neu."
/>

<TryThis>

- Nimm `"Bash(npm test)"` in `allow` auf. Welcher Aufruf ändert sich, und welchen Grund zeigt er jetzt?
- Verschieb `"Bash(git push *)"` von `deny` nach `allow`. Was passiert mit `npm run test && git push`?
- Stell den Modus auf `dontAsk`. Jeder Aufruf, der gefragt hat, wird jetzt abgelehnt. Probier dann
  `bypassPermissions`: Welche Aufrufe fragen immer noch, und welche werden immer noch abgelehnt?
- Gib `timeout 60 npm run test` als eigenen Befehl ein. Warum läuft er trotzdem?

</TryThis>

Regeln prüft Claude Code, nicht das Modell, also gelten sie, egal was im Prompt steht. Nutze die
Deny-Liste für das, was nie passieren darf, die Ask-Liste für das, was du vorher sehen willst, und
erlaube die Routinebefehle, die dich sonst den ganzen Tag unterbrechen würden.
