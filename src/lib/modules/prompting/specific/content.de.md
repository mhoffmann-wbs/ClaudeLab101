<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Claude beginnt jede Aufgabe damit, deinen Code zu lesen, und darin ist es gut: Es findet die Dateien,
die Konventionen und das Test-Setup selbst. Was es nicht finden kann, ist das, was nie im Repo stand:
ein Preis, den jemand festgelegt hat, welchen von zwei Wegen du lieber hättest, was für dich „fertig“
heißt. Ein konkreter Prompt gibt genau das mit
(siehe <DocLink page="best-practices" anchor="write-a-specific-prompt">einen konkreten Prompt
schreiben</DocLink>). Die Doku bringt es auf drei Dinge: **was** du willst, **wo** Claude suchen soll
und **woran Claude merkt, dass es geklappt hat**.

Hier ist der Liegewagen-Prompt aus der Tool-Schleife, zerlegt. Schalte seine Teile an und aus und sieh
dir an, wie die Sitzung in `sleeper` laufen kann, gestartet mit `lab/specific.json` im Modus
acceptEdits:

<Lesson panel="prompt" />

Was jeder Teil ändert:

- **Was: der Preis.** Nichts im Repo sagt, was ein Liegewagen kosten soll. Ohne den Preis findet
  Claude die Tarife, sieht Sitzplätze bei 9 und Schlafwagen bei 21 Cent und fragt dich. Eine Runde
  mehr, und die Antwort hättest du gleich mitgeben können. (Ein Modell kann auch selbst einen Preis
  wählen und es dir sagen; geraten ist es so oder so.) Das ist der Test der Doku dafür, was du
  aufschreiben solltest: Könnte Claude es beim Lesen des Codes finden?
  (siehe <DocLink page="best-practices" anchor="tell-claude-what-it-cant-see">Claude sagen, was es
  nicht sehen kann</DocLink>)
- **Wo: die Datei.** Ohne sie sucht Claude erst nach `couchette` und findet drei Dateien. Mit dem
  Pfad geht es direkt zu `src/fares.ts`. Mit `@src/fares.ts` liest es die Datei gar nicht: Claude Code
  legt sie in deine Nachricht, bevor Claude sie sieht. Gleich viele Tokens, eine Anfrage weniger. Bei
  einer so kleinen Aufgabe kostet die Suche wenig. In einem großen Repo, oder bei einem Namen, der
  überall vorkommt, spart die Datei im Prompt mehr.
- **Prüfung: die Tests ausführen.** Ohne sie bearbeitet Claude die Tarife und meldet Erfolg. Die
  Tests schlagen jetzt fehl (ein alter Test erwartet noch, dass Liegewagen keinen Tarif haben), und
  noch hat es niemand gesehen. Mit der Prüfung sieht Claude den Fehler selbst, repariert den Test und
  führt die Tests noch einmal aus, bis sie durchlaufen
  (siehe <DocLink page="best-practices" anchor="give-claude-a-check-to-run">Claude eine Prüfung zum
  Ausführen geben</DocLink>).

Anders als die beiden anderen Teile ist ein `@` nichts, was Claude liest und dann entscheidet. Das
erledigt Claude Code selbst, jedes Mal gleich
(siehe <DocLink page="common-workflows" anchor="reference-files-and-directories">Dateien und
Verzeichnisse referenzieren</DocLink>). Richte eins auf ein paar Ziele in `sleeper`:

<Lesson panel="mention" />

Was das `@` macht:

- **Eine Datei** kommt mit deiner Nachricht, wenn sie ins Limit des Read-Tools passt (25.000 Tokens
  als Standard; eine Textdatei über 256 KB nicht). Tipp `@`, und Claude Code schlägt Pfade vor; Tab
  vervollständigt sie.
- **Ein Ordner** liefert eine Liste seines Inhalts, nicht die Inhalte der Dateien.
- **Eine Datei in einem Ordner mit eigener `CLAUDE.md`** bringt diese mit: `@migrations/001_routes.sql`
  fügt `migrations/CLAUDE.md` hinzu. Pfadbezogene Regeln laden mit einem `@` nicht. Sie warten auf
  Claudes ersten Read- oder Edit-Aufruf für eine passende Datei.
- **Kein Tool-Aufruf** heißt: Keine PreToolUse-Hooks laufen. Eine Read-Deny-Regel hält eine Datei
  trotzdem draußen: Ist `Read(./.env)` verboten, bekommt Claude bei `@.env` nur den Pfad.
- **`CLAUDE_CODE_DISABLE_FILE_MENTIONS=1`** schaltet das Einfügen ab: Claude bekommt die Pfade und
  liest sie mit seinen eigenen Tools (und deine Hooks laufen). Die Variable zählt aus deiner Shell,
  den Benutzereinstellungen, `--settings` oder verwalteten Einstellungen, aber nicht aus den
  Einstellungen eines Projekts.

<TerminalTask
	start="claude --permission-mode acceptEdits --settings lab/specific.json"
	prompt={terminal.vague}
	expect="Claude sucht, wo die Tarife stehen (eine Suche nach couchette, dann `src/fares.ts`), und fragt dann, was ein Liegewagen kosten soll, oder wählt selbst einen Preis und sagt es. Drück Esc, wenn es anfängt zu bearbeiten, dann führ `/clear` und `git restore .` aus. Schick jetzt `Add couchette fares to @src/fares.ts at 14 cents per km, then run the tests.` Diesmal sucht Claude nicht: Es bearbeitet die Tarife, führt `npm test` aus, sieht `couchettes have no fare yet` fehlschlagen, repariert diesen Test und führt die Tests noch einmal aus, bis sie durchlaufen."
	instead="Liest Claude `src/fares.ts` nach deinem `@` noch einmal, ist das seine Wahl, kein gescheitertes `@`; die Datei war schon in deiner Nachricht. Läuft schon der erste Testlauf durch, hat Claude den alten Test vor dem ersten Lauf repariert. Führt Claude `node --test …` statt `npm test` aus, fragt Claude Code erst, weil nur `Bash(npm test)` erlaubt ist. Schlägt `a sleeper cabin is free on NT401` fehl, ist das der wackelige Test des Starters (etwa jeder zehnte Lauf); Claude merkt es vielleicht und führt die Tests noch einmal aus."
/>

<TryThis>

- Schalte zuerst alle Teile an und dann einen nach dem anderen ab. Bei welchem hört Claude auf, bevor
  es etwas ändert, und bei welchem bleiben die Tests kaputt, ohne dass Claude es merkt?
- Vergleiche den Pfad mit dem `@`. Wie viele Anfragen braucht jede Variante, und wann lädt jeweils die
  Tarif-Regel (`.claude/rules/fares.md`)?
- Richte das `@` auf `.env` und dann auf `src/fares.ts`, mit der Variable in den Projekteinstellungen.
  Was bekommt Claude jeweils, und warum?

</TryThis>

Sag Claude, was es nicht aus dem Repo lesen kann, zeig ihm die Datei (ein `@` gibt sie gleich mit) und
gib ihm eine Prüfung, die mit bestanden oder fehlgeschlagen zurückkommt. Den Rest findet es selbst
heraus.
