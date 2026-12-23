<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Alles, was Claude über deine Sitzung weiß, steht in seinem **Kontextfenster**: der Systemprompt, deine
`CLAUDE.md`-Dateien und Regeln, deine Prompts, jede Datei, die Claude gelesen hat, jede
Befehlsausgabe und seine eigenen Antworten. Jede Anfrage schickt all das erneut. Eine Sitzung füllt
das Fenster Schritt für Schritt, und das meiste davon ist, was Tools zurückgeben.

Hier ist eine Sitzung im Repo `sleeper`
(die <DocLink page="context-window" anchor="what-the-timeline-shows">Zeitleiste der
Dokumentation</DocLink> zeigt eine längere). Die Dateigrößen stammen aus dem Starter-Repo, die übrigen
Zahlen sind Beispielwerte. Erst ergänzt Claude die Liegewagen-Tarife. Dann bittest du es, vier Monate
Buchungslogs durchzugehen. Verschieb den Regler, um die Sitzung abzuspielen, setz mit `/autocompact`
ein Fenster oder drück bei einem beliebigen Schritt `/compact`.

<Lesson />

Was die Sitzung zeigt:

- **Etwa 5.000 Tokens, bevor du tippst.** Systemprompt, Umgebung, Skill-Beschreibungen, `CLAUDE.md`
  und die Regel `testing.md`. Die Tarif-Aufgabe selbst fügt weniger als 3.000 hinzu.
- **Die Logs füllen das Fenster.** Opus 5.5 hat ein Fenster von 1M Tokens, aber standardmäßig nutzt
  Claude Code `auto` und komprimiert nahe 400K: bei etwa 367K
  (siehe <DocLink page="model-config" anchor="compaction-near-400k-on-a-1m-model">Komprimierung nahe
  400K bei einem 1M-Modell</DocLink>). Nach dem vierten Log-Stapel liegt der Kontext über dieser
  Marke, also läuft die automatische Komprimierung, bevor Claude seine Antwort schreibt.
- **Komprimieren behält den Anfang, nicht das Gespräch.** Das Gespräch wird zu einer Zusammenfassung.
  Systemprompt, `CLAUDE.md` und Regeln ohne `paths` laden neu von der Platte. Die Regel `fares.md`
  und jede Datei, die Claude gelesen hat, gehen mit dem Rest in der Zusammenfassung auf. Sie kommen
  zurück, wenn Claude die Dateien wieder berührt
  (siehe <DocLink page="context-window" anchor="what-survives-compaction">was das Komprimieren
  übersteht</DocLink>).

Du kannst vor der automatischen Komprimierung handeln. `/compact focus on the fare change`
komprimiert sofort und sagt der Zusammenfassung, was sie behalten soll. `/autocompact 500k` setzt das
Fenster für dein Modell, `/autocompact auto` kehrt zum Standard zurück
(siehe <DocLink page="model-config" anchor="set-the-auto-compact-window">das Auto-Compact-Fenster
setzen</DocLink>). Die Dokumentation empfiehlt außerdem `/clear` zwischen Aufgaben, die nichts
miteinander zu tun haben, und einen Subagenten für große Lesevorgänge, damit die Dateiinhalte in
seinem Fenster bleiben statt in deinem
(siehe <DocLink page="context-window" anchor="when-your-context-fills-up">wenn sich dein Kontext
füllt</DocLink>).

Deine eigenen Zahlen zeigt `/context`. Es schlüsselt das Fenster nach Kategorien auf, und
`/context all` listet jede Speicherdatei.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude liest `src/fares.ts` und erklärt die Preisberechnung. Führ `/context all` aus: Unter **Memory files** stehen `CLAUDE.md`, `.claude/rules/testing.md` und `.claude/rules/fares.md`. Führ jetzt `/compact` aus und danach noch einmal `/context all`. **Messages** ist auf die Zusammenfassung geschrumpft, und `fares.md` ist weg: Sie lud während des Gesprächs und ging mit ihm in der Zusammenfassung auf. `CLAUDE.md` und `testing.md` sind noch da."
	instead="Steht `fares.md` nach `/compact` noch da, hat Claude seitdem vielleicht wieder eine Tarifdatei gelesen. Sieh im Gespräch nach. Stand sie schon vor `/compact` nicht da, hat Claude `src/fares.ts` nicht mit dem Read-Tool geöffnet."
/>

<TryThis>

- Gib `1m` in das Feld `/autocompact` ein. Komprimiert die Sitzung überhaupt, und wie voll wird sie?
- Gib `200k` ein. Wie oft komprimiert sie jetzt, und nach welchem Schritt das erste Mal?
- Setz zurück, drück `/compact` direkt nach Claudes Zusammenfassung der Tarifänderung und spiel
  weiter. Erspart dir das die automatische Komprimierung später?

</TryThis>

Das Fenster ist ein Budget, das jeder Schritt verbraucht. Halte den Inhalt beim Start klein,
komprimiere oder leere den Kontext, wenn du das Thema wechselst, und lass einen Subagenten Dateien
lesen, die dein Fenster füllen würden.
