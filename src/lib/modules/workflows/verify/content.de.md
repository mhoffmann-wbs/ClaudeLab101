<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Claude hört auf, wenn die Arbeit fertig aussieht. Hat es nichts, was es ausführen kann und was sagt,
ob die Arbeit wirklich fertig _ist_, bleibt ihm nur „sieht fertig aus“, und du wirst zur Testsuite.
Gib ihm etwas, das mit bestanden oder fehlgeschlagen zurückkommt, und Claude schließt die Schleife
selbst: Code ändern, Prüfung ausführen, Ausgabe lesen, reparieren, noch einmal ausführen
(siehe <DocLink page="best-practices" anchor="give-claude-a-check-to-run">Claude eine Prüfung zum
Ausführen geben</DocLink>).

Eine Prüfung hilft nur, wenn sie die Änderung abdeckt. Das `sleeper`-Repo hat einen echten Fehler:
`createBooking` vergibt die ersten freien Betten, egal wo sie liegen. Ist Bett `4-01-1` verkauft,
bekommt ein Paar `4-01-2` und `4-02-1`, zwei verschiedene Abteile. Alle 16 Tests laufen trotzdem
durch, weil keiner ein Paar in ein halb belegtes Abteil bucht. „Führ die Tests aus“ kann also eine
Reparatur nicht von keiner unterscheiden. Ein Test, den du zuerst schreibst, kann es: Er muss vor der
Reparatur fehlschlagen und danach durchlaufen
(siehe <DocLink page="common-workflows" anchor="work-with-tests">mit Tests arbeiten</DocLink>).

Hier ist dieselbe Reparatur mit drei Prompts. Claudes Schritte sind ein Skript; was läuft, was dich
fragt und was jede Prüfung zeigt, kommt aus dem Simulator und dem Starter-Repo:

<Lesson />

- **Nur die Reparatur:** Claude liest, ändert und meldet sich. Nichts ist gelaufen.
- **Die Reparatur, dann die Tests:** ein grüner Lauf. Das sieht wie ein Beweis aus, aber derselbe Lauf
  war auch vor der Reparatur grün.
- **Zuerst ein fehlschlagender Test:** Der neue Test schlägt mit genau dem Fehler fehl (`4-01-2` und
  `4-02-1`) und läuft nach der Reparatur durch. Erst rot, dann grün: Das ist der Beleg.

Jeder Testlauf ist ein Bash-Aufruf. Ohne Allow-Regel für `npm test` fragt dich Claude Code jedes Mal,
und die Schleife steht, bis du antwortest. Die `CLAUDE.md` des Starter-Repos nennt `npm test` als den
Befehl, der die Tests ausführt; diese Zeile sagt Claude, welche Prüfung es nehmen soll.

Lass dir von Claude auch Belege geben: den Befehl, den es ausgeführt hat, und seine Ausgabe. „Alle
Tests laufen durch“ allein sagt dir wenig. Soll Claude Code statt Claude auf der Prüfung bestehen,
nimm <DocLink page="goal">/goal</DocLink>, wo ein Modell deine Bedingung nach jedem Zug prüft, oder
einen `Stop`-Hook, der die Tests ausführt
(siehe <DocLink page="best-practices" anchor="enforce-the-check-with-a-stop-hook">die Prüfung mit
einem Stop-Hook erzwingen</DocLink>).

<TerminalTask
	start="claude --settings lab/verify.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Claude liest `src/booking.ts` und `test/booking.test.ts` und ergänzt einen Test. Das erste `npm test` läuft ohne Rückfrage und schlägt fehl: Der neue Test bekommt `4-01-2` und `4-02-1`. Dann ändert Claude `createBooking`, führt `npm test` noch einmal aus und hört mit grünen Tests auf, die Ausgabe als Beleg dabei."
	instead="`test/upgrade.test.ts` schlägt ab und zu absichtlich fehl; ist das der einzige Fehler, bitte Claude, die Tests noch einmal auszuführen. Fragt dich `npm test`, hat Claude Code `lab/verify.json` nicht geladen: Prüf den Startbefehl. Mit `git checkout src test` fängst du von vorn an."
/>

<TryThis>

- Wähl **die Reparatur, dann die Tests**. Wäre dieser Lauf auch vor Claudes Änderung grün gewesen?
- Schalt die Allow-Regel aus. Wie oft fragt dich Claude Code bei **zuerst ein fehlschlagender Test**,
  und bei welchem Aufruf?
- Warum verlangt der Prompt, dass Claude den neuen Test fehlschlagen sieht, bevor es etwas repariert?

</TryThis>

Bevor Claude etwas ändert, sorg dafür, dass es eine Prüfung gibt, die ohne die Änderung fehlschlägt.
Schreib den Befehl in die `CLAUDE.md`, erlaube ihn, und verlang am Ende die Ausgabe.
