<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Wenn du für dieselbe Art Aufgabe immer wieder dieselben Anweisungen tippst, pack sie in einen
Skill: einen Ordner in `.claude/skills/` mit einer `SKILL.md` darin. Das YAML-Frontmatter oben sagt,
wann er passt, das Markdown darunter ist das, was Claude befolgt, und der Ordnername ist der Befehl,
den du tippst
(siehe <DocLink page="skills" anchor="create-your-first-skill">den ersten Skill anlegen</DocLink>).
Ein Skill kostet fast nichts, bis ihn jemand benutzt: Claude sieht nur seine Beschreibung. Der
Inhalt kommt in die Unterhaltung, wenn der Skill aufgerufen wird, und bleibt dann dort.

Das Repo `sleeper` hat einen: `quote`, der mit `scripts/quote.ts` den Preis einer Reise ermittelt.
Bearbeite ihn, wähle eine Nachricht und sieh, was Claude bekommt:

<Lesson />

- **Bevor du tippst.** Claude bekommt eine Zeile pro Skill: Name und `description` (plus
  `when_to_use`), abgeschnitten bei 1.536 Zeichen. Der Inhalt kostet noch nichts. Mit
  `disable-model-invocation: true` fällt auch diese Zeile weg, und Claude kann den Skill nicht von
  sich aus aufrufen; `user-invocable: false` macht das Gegenteil und nimmt ihn aus dem `/`-Menü
  (siehe <DocLink page="skills" anchor="control-who-invokes-a-skill">wer einen Skill
  aufruft</DocLink>).
- **Wer ihn aufruft.** `/quote …` am Anfang deiner Nachricht führt ihn aus. Eine Frage, die zur
  description passt, lässt Claude ihn laden, mit Argumenten, die es selbst wählt. `/quote` später
  in der Nachricht, als eigenes Wort, führt noch nichts aus: Es ist deine Erlaubnis, dass Claude ihn
  für diese Nachricht ausführt.
- **Argumente.** `$ARGUMENTS` ist alles, was du nach dem Namen getippt hast, `$0` und `$1` sind
  einzelne Wörter, und die Namen in `arguments` stehen für Positionen. Ein fehlendes benanntes
  Argument wird leer, ein fehlendes `$1` bleibt stehen. Nimmt kein Platzhalter die Argumente auf,
  hängt Claude Code `ARGUMENTS: …` an
  (siehe <DocLink page="skills" anchor="pass-arguments-to-skills">Argumente übergeben</DocLink>).
- **`!`-Befehle.** Eine Zeile wie `` !`node scripts/quote.ts --routes` `` läuft, bevor Claude
  irgendetwas sieht, und ihre Ausgabe nimmt den Platz der Zeile ein. Sie fragt dich nie: Ein Befehl,
  den deine Regeln nicht erlauben, bricht den ganzen Aufruf ab. `allowed-tools` gibt ihn vorab
  frei, dazu Claudes eigene passende Aufrufe, bis zu deiner nächsten Nachricht
  (siehe <DocLink page="skills" anchor="inject-dynamic-context">dynamischen Kontext
  einbetten</DocLink>).
- **Danach.** Der Text bleibt in der Unterhaltung; Claude Code liest die Datei nicht noch einmal.
  Nach einer Kompaktierung holt es den letzten Aufruf jedes Skills zurück: die ersten 5.000 Tokens
  von jedem, 25.000 insgesamt, die neuesten zuerst, sodass ältere Skills herausfallen können
  (siehe <DocLink page="skills" anchor="skill-content-lifecycle">Lebenszyklus der
  Skill-Inhalte</DocLink>).

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Keine Berechtigungsabfrage. Claude führt `node scripts/quote.ts NT401 couchette 2` aus, das fehlschlägt, und sagt dir, dass es für Couchettes noch keinen Preis gibt, statt einen zu nennen. Tippe danach `/quo`: Das Menü zeigt `/quote` mit `[route] [class] [passengers]`."
	instead="Sagt Claude Code, der Befehl sei unbekannt, prüfe, dass du es im Ordner `sleeper` gestartet hast und dass `.claude/skills/quote/SKILL.md` existiert, und führe dann `/reload-skills` aus."
/>

<TryThis>

- Füge `disable-model-invocation: true` ins Frontmatter ein. Was sieht Claude, bevor du tippst,
  und welche der vier Nachrichten erreichen den Skill noch?
- Wähle `/quote NT401`. Was wird aus `$cls` und `$passengers`, und was macht Claude daraus?
- Lösche die Zeile `allowed-tools` und schick `/quote NT401 couchette 2`. Warum sieht Claude den
  Skill nie?
- Wie viele Skills kannst du nach `/quote` aufrufen, bevor eine Kompaktierung ihn weglässt?

</TryThis>

Ein Skill ist eine einzeilige Beschreibung, bis er benutzt wird, und ein stehender Prompt, sobald
er es ist. Schreib die description so, dass sie passt, stell das, was immer gelten muss, an den
Anfang, und gib nur die Befehle frei, die der Skill wirklich ausführt.
