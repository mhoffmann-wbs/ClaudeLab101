<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Manche Aufgaben enthalten eine Entscheidung, die nur du treffen kannst. In `sleeper` schreibt der
Agentur-Export Buchungen als CSV-Datei, die Reisebüros abholen, und die Software der Agenturen liest
genau sechs Spalten ein. Das steht in einem Meeting-Protokoll, nicht im Repo. Bittest du Claude, dem
Export die Aufschlüsselung des Preises hinzuzufügen, liegen zwei neue Spalten nahe. Die Tests laufen
durch, denn auch sie wissen nichts von den Agenturen.

Claude biegt also falsch ab, und die Frage ist, wann du es merkst und wie du zurückkommst. Die Doku
hält die Werkzeuge knapp: **Esc** drücken, sobald Claude abdriftet, **`/rewind`**, um Code und
Gespräch zurückzudrehen, **`/clear`**, um neu anzufangen, und vor all dem: einen **Plan** verlangen
(siehe <DocLink page="best-practices" anchor="steer-the-session">die Sitzung lenken</DocLink>). Hier
ist dieselbe Aufgabe auf vier Wegen, gestartet mit `lab/plan-first.json` im Modus acceptEdits:

<Lesson />

Womit dich jeder Weg zurücklässt:

- **Direkt los, dann korrigieren.** Du sagst, was falsch ist, und Claude repariert es: zwei weitere
  Bearbeitungen, ein weiterer Testlauf. Das klappt, aber der erste Versuch bleibt im Kontext, und
  Claude liest ihn bei jeder Anfrage mit. Nach zwei gescheiterten Korrekturen rät die Doku von einer
  dritten ab.
- **Direkt los, dann `/rewind`.** Restore code and conversation stellt die drei Dateien wieder her,
  die Claude bearbeitet hat, und verwirft das Gespräch ab deinem ersten Prompt
  (siehe <DocLink page="checkpointing" anchor="rewind-and-summarize">zurückspulen und
  zusammenfassen</DocLink>). Der Prompt steht wieder in der Eingabe, und du schreibst ihn mit dem neu,
  was du gelernt hast. Claude macht die ganze Aufgabe noch einmal, das braucht die meisten Anfragen,
  aber von einem sauberen Anfang aus. Ein Rewind stellt nur Änderungen mit Claudes Datei-Tools wieder
  her, keine Dateien, die ein Shell-Befehl geändert hat.
- **Direkt los, dann `/clear`.** Der Kontext ist leer, aber `/clear` fasst keine Dateien an: Der erste
  Versuch steckt noch in allen dreien. Claude findet zwei zusätzliche Spalten, von denen es nicht
  mehr weiß, dass es sie geschrieben hat. Hier entfernt es sie, nur weil dein neuer Prompt sechs
  Spalten erwähnt. Ohne das blieben sie stehen. Spul erst zurück (oder führ `git restore` aus), wenn
  auch die Dateien zurück sollen.
- **Erst planen.** Claude liest dieselben drei Dateien und antwortet mit einem Plan statt mit Code.
  Der Plan sagt „zwei neue Spalten“, und du korrigierst ihn mit einem Satz. Noch gibt es nichts
  rückgängig zu machen. Die wenigsten Anfragen, die wenigsten Bearbeitungen, und die falsche Idee hat
  nur als Textzeile existiert.

„Bearbeite noch nichts“ ist eine Bitte: Claude hält sich fast immer daran, aber es entscheidet
selbst. Der Plan-Modus macht daraus eine Regel. Claude Code hält die Datei-Tools zurück, bis du den
Plan freigibst, und `Ctrl+G` öffnet den Plan in deinem Editor
(siehe <DocLink page="permission-modes" anchor="analyze-before-you-edit-with-plan-mode">Plan-Modus</DocLink>
und das Modul zum Plan-Modus). Weißt du selbst noch nicht, was du willst, geh einen Schritt früher
an: Lass dich von Claude befragen, bis es die Spezifikation schreiben könnte
(siehe <DocLink page="best-practices" anchor="brainstorm-with-claude-first">erst mit Claude
brainstormen</DocLink>).

<TerminalTask
	start="claude --permission-mode acceptEdits --settings lab/plan-first.json"
	prompt={terminal.prompt}
	expect="Claude liest den Export, `src/booking.ts` und den Test des Exports und antwortet dann mit einem Plan, ohne etwas zu bearbeiten. Fügt der Plan der CSV Spalten hinzu, schick die Korrektur: `The agencies parse exactly six columns, so the CSV stays as it is. Put the breakdown in a second file, one line per booking code, and update the plan.` Claude antwortet mit einem neuen Plan. Schick `Go ahead, then run the tests.` Claude bearbeitet die drei Dateien und führt `npm test` aus. Führ dann `/rewind` aus, wähl deinen ersten Prompt und **Restore code and conversation**: `git diff` zeigt wieder keine Änderungen."
	instead="Schlägt schon der erste Plan eine zweite Datei vor, hat Claude richtig geraten; schick die Korrektur trotzdem und sieh, wie sich der Plan weniger ändert. Fängt Claude an zu bearbeiten, bevor du loslegen sagst, drück Esc und `/rewind`; der Plan-Modus (`Shift+Tab`) hätte die Bearbeitungen zurückgehalten. Schlägt `a sleeper cabin is free on NT401` fehl, ist das der wackelige Test des Starters (etwa jeder zehnte Lauf)."
/>

<TryThis>

- Vergleiche „direkt los, dann korrigieren“ mit „erst planen“. Wo landet die Korrektur jeweils, und
  was hat Claude am Ende noch im Kontext?
- Wähl `/clear`. Welche Dateien enthalten den ersten Versuch, wenn das neue Gespräch beginnt, und was
  würde aus den zwei Spalten, wenn der neue Prompt die sechs Spalten nicht erwähnte?
- Wähl `/rewind`. Warum braucht es mehr Anfragen als das Korrigieren, und was bekommst du dafür?

</TryThis>

Verlang einen Plan, wenn die Aufgabe eine Entscheidung enthält, die nur du treffen kannst: Eine
Korrektur im Plan kostet einen Satz, eine Korrektur im Code kostet Bearbeitungen. Gibt es schon Code,
korrigier einmal. Danach spul zurück (Code und Gespräch) oder fang mit `/clear` neu an (nur das
Gespräch) und schreib den besseren Prompt.
