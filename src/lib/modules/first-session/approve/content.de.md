<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Wenn ein Aufruf fragt, hält Claude Code an und zeigt eine **Berechtigungsabfrage**: was Claude
gleich tun will, darunter deine Antworten. Bei einem Bash-Befehl heißt die Abfrage
**Bash command**, zeigt den Befehl und fragt **Do you want to proceed?** Die Antworten
unterscheiden sich je nach Tool, und jede wirkt anders auf den Aufruf, auf den Rest von Claudes Zug
und auf deine Einstellungen
(siehe <DocLink page="permissions" anchor="permission-system">das Berechtigungssystem</DocLink>).

Hier ist noch einmal die Sitzung aus dem letzten Modul, im Manual-Modus ohne Regeln. Die Änderung
und der Testlauf fragen. Wähl bei jeder Abfrage eine Antwort und sieh zu, was läuft, wo der Zug
endet und was Claude Code festhält:

<Lesson />

Was die Antworten bewirken:

- **Yes** führt den Aufruf einmal aus. Derselbe Aufruf fragt beim nächsten Mal wieder.
- **Yes, and don't ask again** führt den Aufruf aus und speichert eine Allow-Regel in
  `.claude/settings.local.json` im Wurzelverzeichnis des Repos. Die Regel gilt in jeder späteren
  Sitzung in diesem Repo. Für `npm test` lautet sie `Bash(npm test *)`, und das ` *` heißt, dass
  auch `npm test -- test/cabins.test.ts` läuft. Bei einem zusammengesetzten Befehl speichert Claude
  Code eine Regel für jeden Teil, der eine Freigabe braucht: Das `tail` hinter der Pipe liest nur,
  also bekommt nur `npm test` eine Regel
  (siehe <DocLink page="permissions" anchor="compound-commands">zusammengesetzte Befehle</DocLink>).
- **Datei-Abfragen** haben kein „don't ask again“. Sie bieten stattdessen eine Freigabe für den
  Rest der Sitzung an (`Shift+Tab` wählt sie). Sie wird nicht gespeichert, in der nächsten Sitzung
  fragt die Änderung also wieder.
- **Yes, and switch to auto mode** erscheint bei Bash-Abfragen nur, wenn dir der Auto-Modus zur
  Verfügung steht. Die Antwort führt den Aufruf aus und schaltet die Sitzung in den Auto-Modus
  (siehe <DocLink page="permission-modes" anchor="switch-permission-modes">Modi wechseln</DocLink>).
- **No** mit Kommentar: Geh auf **No**, drück `Tab` und schreib deine Begründung. Der Aufruf läuft
  nicht, und Claude bekommt deinen Kommentar und arbeitet damit weiter
  (siehe <DocLink page="permissions" anchor="add-a-comment-when-you-answer-a-permission-prompt">einen Kommentar anfügen</DocLink>).
- **No** ohne Kommentar, oder `Esc`, lehnt den Aufruf ab und beendet Claudes Zug. Die Aufrufe danach
  finden nie statt.

Manche Abfragen bieten nur ein einmaliges **Yes** an, weil eine gespeicherte Regel mehr erlauben
würde, als die Abfrage zeigt. `watch npm test` und `find … -delete` sind solche Fälle. Und eine
gespeicherte Regel steht nicht über einer Ask-Regel aus den Projekteinstellungen: Fragt das Projekt
vor `npm run db:migrate`, ändert deine lokale Freigabe daran nichts
(siehe <DocLink page="settings" anchor="permission-rules-combine-differently-than-you-expected">wenn Regeln anders zusammenwirken</DocLink>).
Gib `/permissions` ein, um jede Regel mit ihrer Datei zu sehen und eine zu entfernen.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude Code fragt vor dem Testlauf. Wähl **Yes, and don't ask again**, die Option, die `npm test *` nennt. Die Tests laufen. Gib jetzt `/permissions` ein: Dort steht die neue Allow-Regel `Bash(npm test *)` mit ihrer Datei, `.claude/settings.local.json`. Bitte Claude, die Tests noch einmal laufen zu lassen: Diesmal laufen sie ohne Nachfrage. Beende Claude Code und sieh dir `.claude/settings.local.json` an: Die Regel steht darin. Lösch die Datei, wenn du fertig bist, denn spätere Aufgaben erwarten, dass `npm test` fragt."
	instead="Nennt die Option einen anderen Befehl, hat Claude die Tests anders gestartet (zum Beispiel mit `node --test …`), und die Regel nennt diesen Befehl. Bitte ausdrücklich um `npm test` und versuch es noch einmal. Erscheint gar keine Nachfrage, prüf, ob die Statusleiste `manual mode on` zeigt und ob `.claude/settings.local.json` schon existiert."
/>

<TryThis>

- Beantworte die Änderung mit `Esc`. Welche Aufrufe finden nie statt?
- Antworte jetzt mit **No** und einem Kommentar. Was ändert sich für den Testlauf?
- Schalte „Der Auto-Modus steht mir zur Verfügung“ ein. Welche Abfrage bekommt die zusätzliche
  Option, welche nicht?
- Würde `npm run test` nach „don't ask again“ für `npm test` ohne Nachfrage laufen?

</TryThis>

Antworte mit **Yes**, wenn du den Aufruf beim nächsten Mal wieder sehen willst. Speichere eine Regel
nur für Befehle, die du auch ungesehen laufen lassen würdest, und nutze **No** mit Kommentar, um
Claude umzulenken, statt es anzuhalten. Jede gespeicherte Regel landet in einer Datei, die du lesen,
ändern und löschen kannst.
