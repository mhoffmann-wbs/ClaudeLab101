<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Deine Berechtigungsregeln decken die Aufrufe ab, an die du gedacht hast. Jeden anderen Aufruf
entscheidet der **Berechtigungsmodus**: Er fragt dich, gibt den Aufruf frei oder lehnt ihn ab. Der
Modus legt die Grundlinie fest, die Regeln liegen darüber. Deny-Regeln gelten in jedem Modus,
Ask-Regeln ebenso, nur macht `dontAsk` aus ihrer Nachfrage eine Ablehnung (siehe die Tabelle
der <DocLink page="permission-modes" anchor="available-modes">verfügbaren Modi</DocLink>).

Es gibt einen sechsten Modus, `auto`. Dort prüft ein Klassifikator-Modell jeden Aufruf an deiner
Stelle, und seit v2.1.283 starten interaktive Terminal-Sitzungen darin, wenn du keinen anderen Modus
wählst. Einen Klassifikator kann man nicht simulieren, darum fehlt er in der Matrix unten, und die
Terminal-Aufgaben dieser App nennen ihren Modus mit `--permission-mode`. So siehst du die
Nachfragen, die der Text beschreibt. Der Plan-Modus ist so dargestellt, wie er sich verhält, wenn
der Auto-Modus nicht verfügbar ist oder die Einstellung `useAutoModeDuringPlan` aus ist.

Das Repo `sleeper` hat diesmal eine kleine Projekteinstellung: Die Tests dürfen laufen, Migrationen
fragen nach, und `.env` ist tabu. Hier sind dieselben Aufrufe in jedem Modus. Wähle einen Modus, um
die Begründungen zu sehen.

<Lesson />

Lies die Matrix Spalte für Spalte:

- **`default`** führt Lesezugriffe im Arbeitsverzeichnis, reine Lesebefehle und deine Allow-Regeln
  aus. Alles andere, was keine Deny-Regel ablehnt, fragt dich. Die Statusleiste nennt ihn Manual
  Mode.
- **`acceptEdits`** führt zusätzlich Dateiänderungen und die Dateisystem-Befehle `mkdir`, `touch`,
  `rm`, `rmdir`, `mv`, `cp` und `sed` aus, solange die Pfade in deinen Arbeitsverzeichnissen liegen.
  Andere Befehle wie `npm install` fragen weiterhin (siehe
  den <DocLink page="permission-modes" anchor="auto-approve-file-edits-with-acceptedits-mode">Modus acceptEdits</DocLink>).
- **`plan`** ist zum Erkunden da: Claude liest, untersucht und schreibt einen Plan. Änderungen warten,
  bis du den Plan freigibst.
- **`dontAsk`** macht aus jeder Nachfrage eine Ablehnung. In seiner Spalte steht nie „fragt dich“,
  ein Lauf in der CI kann also nicht an einer Frage hängen bleiben. Durch kommen nur Lesezugriffe,
  reine Lesebefehle und deine Allow-Regeln.
- **`bypassPermissions`** führt fast alles aus, auch Schreiben in geschützte Pfade wie
  `.claude/settings.json`. Deny-Regeln lehnen weiterhin ab, Ask-Regeln fragen weiterhin, und das
  Löschen eines kritischen Pfads wie `rm -rf ~` fragt ebenfalls: siehe
  die <DocLink page="permission-modes" anchor="actions-no-mode-auto-approves">Aktionen, die kein Modus
  freigibt</DocLink>. Nutze ihn nur in einem Container oder einer VM.

`.claude/settings.json` gehört zu
den <DocLink page="permission-modes" anchor="protected-paths">geschützten Pfaden</DocLink>. Jeder Modus
hat für Schreiben dort seine eigene Antwort, und keine Allow-Regel ändert sie.

Den Modus wechselst du während einer Sitzung mit `Shift+Tab`. Das schaltet reihum durch `default` →
`acceptEdits` → `plan`, dazu `auto`, wenn er verfügbar ist. `bypassPermissions` kommt nur dazu, wenn
du mit ihm gestartet bist, `dontAsk` nie. Um in einem Modus zu starten, gib `--permission-mode` an
oder setze `permissions.defaultMode` in einer Einstellungsdatei. Die Einstellungen eines Projekts
können dich allerdings nicht in `auto` oder `bypassPermissions` starten lassen
(siehe <DocLink page="permission-modes" anchor="switch-permission-modes">Modus wechseln</DocLink>).

<TerminalTask
	start="claude --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Die Statusleiste zeigt `⏵⏵ accept edits on`. Claude ändert `src/fares.ts`, ohne zu fragen. Wenn es `npm test` ausführen will, fragt Claude Code dich: acceptEdits gibt Änderungen und Dateisystem-Befehle frei, keine Testläufe. Gib es frei. Ein Test, der erwartet, dass Liegewagen noch keinen Fahrpreis haben, schlägt jetzt fehl, und Claude passt auch diesen Test an, ohne zu fragen."
	instead="Läuft `npm test` ohne Nachfrage, gibt eine Allow-Regel in deiner eigenen `~/.claude/settings.json` es frei. Tippe `/permissions`, um zu sehen, welche. Zeigt die Statusleiste einen anderen Modus, drück `Shift+Tab`, bis dort `accept edits on` steht."
/>

<TryThis>

- Wähle `acceptEdits` und tippe `touch src/couchette.ts` als eigenen Befehl. Dann
  `timeout 5 touch src/couchette.ts`. Warum fragt der zweite nach?
- Tippe `mkdir ../elsewhere`. In welchen Modi läuft er, und warum nicht in `acceptEdits`?
- Welche zwei Aufrufe fragen sogar in `bypassPermissions` nach? Was haben sie gemeinsam?

</TryThis>

Wähle den Modus nach der Arbeit, die gerade ansteht: `default`, wenn du jeden Schritt sehen willst,
`acceptEdits`, wenn du den Diff hinterher prüfst, `plan` vor einer Änderung, die du noch nicht
verstehst, und `dontAsk` mit einer kurzen Allow-Liste für Skripte. Deine Regeln gelten in allen
davon.
