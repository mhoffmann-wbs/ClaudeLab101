<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Eine Zeile in CLAUDE.md wie „ändere nichts in `src/legacy/`“ ist eine Bitte: Claude hält sich meist
daran. Ein **Hook** ist ein Befehl, den Claude Code selbst an einem festen Punkt der Sitzung ausführt,
jedes Mal, egal was Claude entscheidet. Er kann einen Tool-Aufruf prüfen, bevor er läuft, nach einer
Änderung die Tests starten oder beim Sitzungsstart Kontext ergänzen
(siehe <DocLink page="hooks-guide" anchor="set-up-your-first-hook">deinen ersten Hook einrichten</DocLink>).

Hooks stehen im Schlüssel `hooks` einer Einstellungsdatei. Du teilst sie also mit dem Projekt oder
behältst sie für dich, wie jede andere Einstellung
(siehe <DocLink page="hooks" anchor="hook-locations">wo Hooks stehen</DocLink>). Drei Ebenen
entscheiden, ob ein Hook läuft:

- **Das Event** ist der Punkt in der Sitzung. `SessionStart` feuert, wenn eine Sitzung startet,
  fortgesetzt, geleert oder komprimiert wird, `UserPromptSubmit` und `Stop` einmal pro Zug, und
  `PreToolUse` und `PostToolUse` rund um jeden Tool-Aufruf
  (siehe den <DocLink page="hooks" anchor="hook-lifecycle">Lebenszyklus der Hooks</DocLink>).
- **Der Matcher** grenzt ein Event ein. Bei Tool-Events wird er gegen den Tool-Namen geprüft:
  `Edit|Write` ist eine Liste exakter Namen, alles mit anderen Zeichen ist ein regulärer Ausdruck. Bei
  `SessionStart` wird er gegen die Art des Starts geprüft (`startup`, `resume`, `clear`, `compact`).
  `UserPromptSubmit` und `Stop` ignorieren ihn
  (siehe <DocLink page="hooks" anchor="matcher-patterns">Matcher-Muster</DocLink>).
- **`if`** grenzt einen einzelnen Handler mit genau einer Berechtigungsregel ein, etwa
  `Bash(git push *)` oder `Edit(src/legacy/**)`. Es wirkt nur bei Tool-Events. Bei jedem anderen
  Event läuft ein Handler mit `if` überhaupt nicht.

Hier sind die Hooks für die Terminal-Aufgabe dieses Moduls, in `lab/hooks.json`, und die Momente
einer Sitzung, gegen die sie geprüft werden. Änder das JSON und sieh, welche Handler laufen.

<Lesson />

Lies es Moment für Moment:

- `Read(src/fares.ts)` startet keinen Hook: Die PreToolUse-Matcher nennen `Edit` und `Bash`, der
  PostToolUse-Matcher nennt `Edit|Write`.
- `Edit(src/fares.ts)` passt zum Matcher `Edit`, aber die `if`-Regel `Edit(src/legacy/**)` passt
  nicht, also wird `protect-legacy.ts` übersprungen. Nach der Änderung laufen die Tarif-Tests.
- `Edit(src/legacy/tariff.cjs)` startet `protect-legacy.ts`. Was sein Exit-Code mit dem Aufruf macht,
  ist Thema des nächsten Moduls.
- `npm test && git push origin main` startet `no-push.ts`: `if` prüft jeden Teilbefehl, und
  `git push origin main` passt zu `git push *`
  (siehe <DocLink page="hooks-guide" anchor="filter-by-tool-name-and-arguments-with-the-if-field">das Feld if</DocLink>).
- `Write(src/couchette.ts)` passt zum Matcher `Edit|Write`, aber `if: Edit(src/fares.ts)` passt nur
  auf `Edit`-Aufrufe. Für beide Tools nimmt die Dokumentation zwei Handler, einen mit `Edit(…)` und
  einen mit `Write(…)`.
- Der `SessionStart`-Handler hat den Matcher `startup`. Er läuft also, wenn du `claude` startest,
  aber nicht nach einer Komprimierung.

<TerminalTask
	start="claude --settings lab/hooks.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Tipp vor deinem Prompt `/hooks`: Die Liste zeigt die Hooks nach Event, und bei jedem steht, wo er definiert ist. Dann schick den Prompt. Claude liest `src/legacy/tariff.cjs` und versucht, die Datei zu ändern; der Hook blockiert die Änderung, und Claude sagt dir, warum. Bei `git push` blockiert der zweite Hook genauso. Keiner der beiden Aufrufe fragt dich vorher."
	instead="Wenn Claude `src/legacy/` gar nicht anfassen will, wirkt `.claude/rules/fares.md`: Sag Claude, es soll die Änderung trotzdem versuchen, damit du den Hook siehst. Wenn Claude die Legacy-Datei ändert, prüf, ob du im Repo-Ordner mit `--settings lab/hooks.json` gestartet hast und ob `node --version` 22.18 oder neuer zeigt. Wenn Claude gar nicht pushen will, bitte es ausdrücklich, main zu pushen."
/>

<TryThis>

- Setz das `if` des Push-Hooks auf `Bash(git *)`. Bei welchen Momenten läuft `no-push.ts` jetzt?
- Ergänz `"matcher": "Bash"` in der `Stop`-Gruppe. Ändert sich etwas, und warum?
- Gib dem `Stop`-Handler eine `if`-Regel. Was passiert mit ihm?
- `Write(src/fares.ts)` startet die Tarif-Tests nicht. Ergänz einen zweiten Handler, damit es klappt.

</TryThis>

Wähl das Event für den Moment, um den es dir geht, halt den Matcher bei den Tool-Namen und setz den
feineren Filter in `if`. Wenn ein Hook etwas verhindern soll, denk daran, dass `if` nur nach bestem
Bemühen filtert: Für eine harte Grenze nimm eine Deny-Regel. Das nächste Modul zeigt, was Exit-Code
und Ausgabe eines Hooks bewirken.
