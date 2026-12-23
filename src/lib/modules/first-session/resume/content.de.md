<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Jeder Prompt, den du sendest, legt einen **Checkpoint** an, einen Wiederherstellungspunkt für die
Dateien, die Claude bearbeitet. Gib `/rewind` ein oder drück zweimal `Esc` bei leerer Eingabezeile,
um das Rewind-Menü zu öffnen. Es listet deine Prompts; wähl einen aus und entscheide, was
zurückkommen soll
(siehe <DocLink page="checkpointing" anchor="rewind-and-summarize">zurückspulen und zusammenfassen</DocLink>):

- **Restore code and conversation** setzt Dateien und Gespräch auf den Moment zurück, in dem du
  diesen Prompt gesendet hast.
- **Restore conversation** geht im Gespräch zurück und lässt die Dateien, wie sie sind.
- **Restore code** setzt die Dateien zurück und behält das Gespräch.

Wenn du das Gespräch zurücksetzt, steht der gewählte Prompt wieder in der Eingabezeile, sodass du
ihn ändern und noch einmal senden kannst. Die beiden Code-Optionen erscheinen nur, wenn es etwas
zurückzusetzen gibt. Das Menü kann auch einen Teil des Gesprächs zusammenfassen, wie ein gezieltes
`/compact`.

Hier ist eine Sitzung im Repo `sleeper` mit drei Prompts. Claude bearbeitet zwei Dateien mit seinen
eigenen Tools, ein `sed`-Befehl benennt `PLACES` in zwei Dateien um, eine Migration legt die
Datenbank an, und du änderst nebenbei zwei Dateien in deinem Editor. Wähl einen Checkpoint und eine
Aktion:

<Lesson />

Ein Checkpoint ist kein Abbild des ganzen Repos. Er umfasst die Dateien, die Claude mit seinen
Datei-Tools geändert hat, und eine Wiederherstellung lässt alles andere in Ruhe
(siehe <DocLink page="checkpointing" anchor="limitations">Einschränkungen</DocLink>):

- **Eine Datei, die nur Bash geändert hat, bleibt.** Die Umbenennung in `src/seatmap.ts` übersteht
  jede Wiederherstellung.
- **Bash-Änderungen an einer Datei, die Claude schon bearbeitet hatte, werden zurückgenommen.**
  `src/cabins.ts` verliert die Umbenennung zusammen mit Claudes Änderung.
- **Deine eigenen Änderungen an so einer Datei gehen verloren.** Dein Kommentar in `src/cabins.ts`
  verschwindet, deine Korrektur in `src/fares.ts` bleibt. Committe oder kopiere deine Arbeit, bevor
  du zurücksetzt.
- **Die Datenbank bleibt.** `npm run db:migrate` hat sie mit einem Bash-Befehl angelegt, also deckt
  sie kein Checkpoint ab. Und Änderungen außerhalb deines Rechners, etwa an einer entfernten
  Datenbank, ein API-Aufruf oder ein Deployment, lassen sich gar nicht per Checkpoint sichern
  (siehe <DocLink page="how-claude-code-works" anchor="undo-changes-with-checkpoints">Änderungen rückgängig machen</DocLink>).

Checkpoints helfen dir, innerhalb einer Sitzung etwas auszuprobieren und wieder zurückzugehen. Git
ersetzen sie nicht.

**Sitzungen werden laufend gespeichert.** Du kannst gehen und wiederkommen
(siehe <DocLink page="sessions" anchor="resume-a-session">eine Sitzung fortsetzen</DocLink>):

- `claude --continue` öffnet die letzte Sitzung im aktuellen Ordner wieder.
- `claude --resume` öffnet eine Auswahl deiner Sitzungen; `/resume` tut dasselbe innerhalb einer
  Sitzung.
- Eine fortgesetzte Sitzung bekommt ihr Gespräch, ihr Modell und ihren Berechtigungsmodus zurück.
  Eine Sitzung im Manual-Modus kommt im Manual-Modus zurück (außer eine Einstellungsdatei setzt
  einen anderen `defaultMode`), und `/rewind` funktioniert weiter, denn die Checkpoints werden mit
  dem Gespräch gespeichert.
- Manche Startoptionen werden nicht wiederhergestellt, darunter `--settings`. Eine Sitzung, die du
  mit `claude --permission-mode default --settings lab/allow-deny.json` gestartet hast, braucht
  `--settings lab/allow-deny.json` noch einmal
  (siehe <DocLink page="sessions" anchor="flags-to-pass-again-when-you-resume">erneut anzugebende Optionen</DocLink>).

`/clear` beginnt ein neues Gespräch mit leerem Kontext. Das alte ist nicht weg: `/resume` holt es
zurück
(siehe <DocLink page="sessions" anchor="manage-context-within-a-session">den Kontext verwalten</DocLink>).
Nutze `/clear`, wenn du zu einer Aufgabe wechselst, die mit der vorigen nichts zu tun hat, damit die
frühere nicht den Kontext füllt.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude fragt, bevor es `src/cabins.ts` ändert; wähl **Yes**. Gib dann `/exit` ein und starte neu mit `claude --continue`: Das Gespräch ist wieder da, und die Statusleiste zeigt `⏸ manual mode on`. Drück zweimal `Esc`: Das Rewind-Menü listet deinen Prompt. Wähl ihn aus und dann **Restore code**. `src/cabins.ts` ist wieder wie vorher, und das Gespräch ist noch da."
	instead="Öffnet sich das Menü nicht, war die Eingabezeile nicht leer: Das erste zweimalige `Esc` hat sie geleert, drück also noch einmal zweimal `Esc` oder gib `/rewind` ein. Fehlt **Restore code**, hat Claude in diesem Zug keine Datei mit seinen eigenen Tools geändert, zum Beispiel weil du die Änderung abgelehnt hast."
/>

<TryThis>

- Setz den Code auf vor Prompt 2 zurück. Warum behält `src/seatmap.ts` die Umbenennung, während
  `src/cabins.ts` sie verliert?
- Setz den Code auf vor Prompt 3 zurück. Welche deiner beiden Änderungen überlebt, und warum?
- Wähl **Restore conversation**. Was passiert mit den Dateien, und was steht danach in der
  Eingabezeile?

</TryThis>

Rewind nimmt Claudes letzte Schritte innerhalb einer Sitzung zurück, `--continue` nimmt eine Sitzung
wieder auf. Keins von beiden ersetzt einen Commit: Committe, bevor du etwas Riskantes probierst, und
was die Dateien verlassen hat, etwa eine Datenbank oder ein Deployment, bleibt getan.
