<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Für sich allein kann ein Modell nur mit Text antworten. Claude Code gibt ihm Tools. Will Claude eine
Datei lesen, eine bearbeiten oder einen Befehl ausführen, ist seine Antwort ein **Tool-Aufruf**.
Claude Code prüft den Aufruf gegen deine Berechtigungen, führt ihn aus und schickt das Ergebnis mit
der nächsten Anfrage zurück. Claude liest das Ergebnis und entscheidet, was als Nächstes kommt: noch
ein Tool-Aufruf oder eine Antwort. Die Antwort beendet den Zug. Das ist die **agentische Schleife**,
und Claude Code ist die Schicht um das Modell, die sie betreibt
(siehe <DocLink page="how-claude-code-works" anchor="the-agentic-loop">die agentische
Schleife</DocLink>).

Die Doku beschreibt drei Phasen, die ineinander übergehen: **Kontext sammeln**, **handeln** und
**Ergebnisse prüfen**. Wie oft Claude die Runde dreht, hängt davon ab, was du fragst. Hier sind eine
Frage und eine Änderung im Repo `sleeper`, gestartet mit `lab/tool-loop.json` im Modus acceptEdits:

<Lesson />

Was die beiden Prompts zeigen:

- **Eine Frage sammelt nur.** Claude liest `src/fares.ts`, verfolgt den Zuschlag in den alten Tarif
  und antwortet: zwei Tool-Aufrufe und drei Anfragen ans Modell, und keine Datei ändert sich.
- **Eine Änderung dreht Runden.** Claude liest die Tarife und ihren Test, bearbeitet `src/fares.ts`
  und führt `npm test` aus. Der Lauf schlägt fehl: Ein alter Test erwartet noch, dass Liegewagen
  keinen Tarif haben. Claude liest den Fehler, bearbeitet den Test und führt die Tests noch einmal
  aus. Das sind sieben Anfragen für einen Prompt, und jedes Ergebnis geht vor der nächsten zurück in
  den Kontext (siehe <DocLink page="how-claude-code-works" anchor="tools">Tools</DocLink>).
- **Claude wählt die Schritte.** Der Prompt nennt die Datei und die Prüfung, aber nicht, welche
  Dateien zu lesen sind oder was bei einem fehlschlagenden Test zu tun ist. Das entscheidet Claude
  aus dem, was jedes Ergebnis ihm sagt.

Du bist auch Teil der Schleife
(siehe <DocLink page="how-claude-code-works" anchor="interrupt-and-steer">unterbrechen und
lenken</DocLink>):

- **Esc** hält Claude sofort an. Der laufende Tool-Aufruf wird abgebrochen, die bisherige Arbeit
  bleibt (die Tarif-Änderung steht in der Datei), und Claude wartet auf deinen nächsten Prompt. Der
  Zug endet ohne Stop-Hooks.
- **Eine Nachricht, die du tippst, während Claude arbeitet,** wird eingereiht. Sobald die laufenden
  Tool-Aufrufe fertig sind, liest Claude sie im selben Zug und passt seinen nächsten Schritt an.
  Kein Anhalten und Neustarten nötig
  (siehe <DocLink page="interactive-mode" anchor="queue-messages-while-claude-works">Nachrichten
  einreihen, während Claude arbeitet</DocLink>).

<TerminalTask
	start="claude --permission-mode acceptEdits --settings lab/tool-loop.json"
	prompt={terminal.prompt}
	expect="Claude liest `src/fares.ts` (und wahrscheinlich den Test), bearbeitet die Tarife und führt `npm test` aus. Ein Test schlägt fehl: `couchettes have no fare yet`. Claude bearbeitet `test/fares.test.ts` und führt `npm test` noch einmal aus, diesmal läuft es durch. Führ jetzt `git restore .` aus, um das rückgängig zu machen, schick denselben Prompt, und tipp, während `npm test` läuft, `Use NT432 for the new test, not NT401.` und drück Enter. Deine Nachricht erscheint als eingereiht, und sobald der Testlauf fertig ist, berücksichtigt Claude sie."
	instead="Claude geht vielleicht andere Schritte, etwa nur `node --test test/fares.test.ts`. Das steht nicht in der Allow-Regel, also fragt Claude Code erst. Läuft schon der erste Testlauf durch, hat Claude den alten Test vor dem ersten Lauf repariert; die Schleife ist kürzer, nicht falsch."
/>

<TryThis>

- Wechsle zwischen der Frage und der Änderung. Durch welche Phasen geht jede, und wie viele Anfragen
  braucht jede?
- Drück Esc während des ersten Testlaufs. Welche Dateien haben sich geändert, und was ist noch kaputt?
- Reih stattdessen die Nachricht ein. Liest Claude sie vor oder nach dem Testlauf, und endet der Zug
  anders?

</TryThis>

Jeder Prompt ist eine Schleife aus Tool-Aufrufen und Ergebnissen. Claude wählt jeden Schritt aus dem,
was der letzte zurückgegeben hat. Gib ihm eine Möglichkeit, seine Arbeit zu prüfen, und greif mit Esc
oder einer eingereihten Nachricht ein, wenn es in die falsche Richtung läuft.
