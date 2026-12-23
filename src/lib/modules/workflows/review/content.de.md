<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Bevor du committest, was Claude getan hat, lies es. `/diff` zeigt die Änderungen in deinem
Arbeitsbaum, ohne dass du Claude Code verlässt: Claudes Änderungen und alles andere, was du noch nicht
committet hast. Die Ansicht **Current** liest aus git. Die Zug-Ansichten (`T1`, `T2`, …) zeigen die
Änderungen eines Prompts, und sie stammen aus Claudes Dateiänderungen, nicht aus git: Eine Änderung
per Shell-Befehl erscheint nur unter **Current**
(siehe <DocLink page="interactive-mode" anchor="review-changes-with-%2Fdiff">Änderungen mit /diff
prüfen</DocLink>).

Dann lass jemanden draufschauen, der den Code nicht geschrieben hat. `/code-review` prüft deinen
Branch auf Fehler in der Logik. Im Terminal läuft es als Subagent im Hintergrund mit eigenem
Kontextfenster: Er hat deine Unterhaltung nicht gesehen und füllt sie nicht. Ohne Ziel liest er die
Commits deines Branches und die nicht committeten Änderungen an **verfolgten** Dateien
(siehe <DocLink page="code-review-local" anchor="choose-what-to-review">auswählen, was geprüft
wird</DocLink>).

Beim Zurücknehmen gibt es denselben Haken: Jedes Werkzeug erreicht andere Änderungen. Hier ist eine
Sitzung mit zwei Prompts. Claude repariert die geteilten Abteile mit einem Test und einer neuen Datei,
ein `sed`-Befehl benennt `PLACES` um, eine Migration legt die Datenbank an, und du ergänzt einen
Kommentar in deinem Editor:

<Lesson />

- **Die Zug-Ansichten** zeigen Claudes drei Dateiänderungen und sonst nichts.
- **`/code-review`** liest jede Änderung an einer verfolgten Datei, auch die `sed`-Umbenennung und
  deinen Kommentar, aber nicht das neue `src/cabinPick.ts`: git verfolgt es noch nicht.
- **`/rewind`** setzt die Dateien zurück, die Claude geändert hat, und nimmt deinen Kommentar mit.
  Was mit einer Datei passiert, die Claude angelegt hat, sagt die Dokumentation nicht; der Simulator
  nimmt an, dass die Wiederherstellung sie entfernt, also prüf danach mit `git status`. Die Umbenennung bleibt, weil nur Bash diese Dateien angefasst
  hat (siehe <DocLink page="checkpointing" anchor="limitations">Einschränkungen</DocLink>).
- **`git restore .`** setzt jede verfolgte Datei zurück, die Umbenennung eingeschlossen, lässt aber
  die neue Datei in Ruhe.
- **Die Datenbank** liegt in `data/`, und das steht in `.gitignore`. Keins der vier sieht sie.

Checkpoints sind zum Zurückgehen innerhalb einer Sitzung da; sie ersetzen keine Versionskontrolle
(siehe <DocLink page="checkpointing" anchor="not-a-replacement-for-version-control">kein Ersatz für
Versionskontrolle</DocLink>). Ein Commit ist das Zurücknehmen, das bleibt. Claude kann ihn für dich
schreiben: Es liest den Diff und führt `git add` und `git commit` aus, die dich fragen, solange keine
Allow-Regel sie freigibt. Noch etwas zu `/code-review --fix`: Im Hintergrund passieren seine
Änderungen außerhalb deiner Checkpoints, also setzt `/rewind` Dateien, die Claude nicht schon geändert
hatte, nicht zurück. Nimm dafür git.

<TerminalTask
	start="claude --settings lab/verify.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Mach das nach der Aufgabe aus dem Verify-Modul, solange die Abteil-Reparatur noch nicht committet ist. Tipp zuerst `/diff`: Du siehst `src/booking.ts` und `test/booking.test.ts`. Dann tipp `/code-review`: Die Prüfung läuft im Hintergrund, und ihre Befunde kommen in der Unterhaltung an. Dann schick den Prompt. Claude führt vielleicht ohne Rückfrage `git status` und `git diff` aus, weil sie nur lesen. Vor `git add` und `git commit` fragt dich Claude Code. `git log -1` zeigt die Nachricht, die Claude geschrieben hat."
	instead="Öffnet `/diff` statt eines Panels einen Dialog über der Eingabe, nutzt dein Terminal den klassischen Renderer oder ist schmaler als 110 Spalten; die Änderungen sind dieselben. Gibt es nichts zu prüfen, mach zuerst die Verify-Aufgabe oder ändere irgendeine Datei."
/>

<TryThis>

- Welche von Claudes Änderungen übersieht `/code-review`, und was sorgt dafür, dass es sie sieht?
- Wo taucht die `sed`-Umbenennung auf, und was macht `/rewind` mit ihr?
- Was nimmt `git restore .` zurück, das `/rewind` stehen lässt, und warum?

</TryThis>

Prüf den Arbeitsbaum, nicht nur Claudes Züge: `/diff` zum Selberlesen, `/code-review` für eine zweite
Meinung, und neue Dateien vorher mit `git add` aufnehmen. Dann committe, und lass den Commit dein
Zurücknehmen sein.
