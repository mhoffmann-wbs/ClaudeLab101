<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Eine Änderung, die du noch nicht durchdacht hast, gelingt besser in vier Schritten: Claude
**erkundet** den Code, schreibt einen **Plan**, du gibst ihn frei, und erst dann **codet** und
**committet** es. Der Plan-Modus ist der Teil von Claude Code, der diese Schritte auseinanderhält. Im
Plan-Modus liest Claude Dateien, führt Befehle aus, um sich umzusehen, und schreibt einen Plan.
Änderungen über seine Datei-Tools warten, bis du den Plan freigibst
(siehe <DocLink page="permission-modes" anchor="analyze-before-you-edit-with-plan-mode">Plan-Modus</DocLink>).

Dorthin kommst du auf drei Wegen: Starte mit `claude --permission-mode plan`, drück `Shift+Tab`, bis
die Statusleiste `⏸ plan mode on` zeigt, oder stell `/plan` vor einen einzelnen Prompt. Der Prompt
selbst zählt trotzdem. Nenn die Datei, sag, woran man erkennt, dass es fertig ist, und Claudes Plan
beginnt bei dem, was du weißt, statt bei einer Vermutung
(siehe <DocLink page="best-practices" anchor="write-a-specific-prompt">einen genauen Prompt
schreiben</DocLink>).

Wenn der Plan fertig ist, fragt Claude, wie es weitergeht. Jede Antwort, die den Plan freigibt,
verlässt auch den Plan-Modus und schaltet die Sitzung in einen anderen Modus, und dieser Modus
entscheidet, was dich noch fragt
(siehe <DocLink page="permission-modes" anchor="review-and-approve-a-plan">einen Plan prüfen und
freigeben</DocLink>). Wähl eine Antwort:

<Lesson />

- **Erkunden** läuft ohne Rückfrage: Lesen im Arbeitsverzeichnis, `grep` aus der Liste der reinen
  Lesebefehle und `npm test` über die Allow-Regel.
- **Yes, auto-accept edits** schaltet auf `acceptEdits`. Die beiden Änderungen laufen, aber
  `git add` und `git commit` fragen weiterhin: Das sind keine Dateiänderungen.
- **Yes, manually approve edits** schaltet auf `default`. Du siehst jede Änderung, bevor sie passiert.
- **No, keep planning** bleibt im Plan-Modus, und du sagst Claude, was es ändern soll. Die Änderungen
  würden weiter warten.

Zwei Dinge zeigt das Bild nicht. Steht dir der Auto-Modus zur Verfügung, heißt die erste Antwort
**Yes, and use auto mode**, und während du planst, prüft ein Klassifikator Shell-Befehle, statt dich
zu fragen. Und ein Shell-Befehl, der beim Planen läuft, kann deine Dateien ändern: Der Plan-Modus hält
Claudes Datei-Tools zurück, nicht jeden Befehl. Mit `Ctrl+G` öffnest du den Plan an der Rückfrage in
deinem Editor und kannst ihn ändern, bevor Claude anfängt.

<TerminalTask
	start="claude --settings lab/plan-mode.json --permission-mode plan"
	prompt={task.prompt}
	expect="Die Statusleiste zeigt `⏸ plan mode on`. Claude liest `src/fares.ts` und `test/fares.test.ts` und führt vielleicht `npm test` aus, alles ohne Rückfrage. Dann zeigt es einen Plan und fragt, wie es weitergeht. Wähl **Yes, manually approve edits**: Claude Code fragt dich vor jeder Änderung und noch einmal vor `git add` und `git commit`."
	instead="Heißt die erste Antwort **Yes, and use auto mode**, steht dir in deiner Sitzung der Auto-Modus zur Verfügung; wähl trotzdem die manuelle Antwort. Fängt Claude ohne Plan an zu ändern, schau auf die Statusleiste: Du bist nicht im Plan-Modus. Mit `git checkout src test` fängst du von vorn an."
/>

<TryThis>

- Wähl **Yes, auto-accept edits**. Welche Aufrufe fragen noch, und warum?
- Ergänz Allow-Regeln, sodass der Commit nach beiden **Yes**-Antworten ohne Rückfrage läuft. Welche
  zwei Regeln brauchst du?
- Ergänz `"Edit"` in der Allow-Liste. Warum ändert das die Änderungen nach **Yes, manually approve
  edits**, aber nicht nach **No, keep planning**?

</TryThis>

Plane vor einer Änderung, die du noch nicht verstehst, und lass es bei einer Ein-Zeilen-Korrektur. Die
Antwort am Ende des Plans ist auch die Wahl eines Modus: Gib mit `acceptEdits` frei, wenn du den Diff
hinterher liest, und mit `default`, wenn du jeden Schritt sehen willst.
