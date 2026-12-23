<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Claude Code ist ein Programm auf deinem Rechner; das Denken übernimmt ein Claude-Modell auf den
Servern von Anthropic. Es gibt vier Familien: **Opus** für die meiste Programmierarbeit,
**Sonnet** für leichtere Aufgaben, **Haiku** für einfache, schnelle und **Fable** für die
schwierigsten und längsten. Einen vollen Modellnamen tippst du selten. Ein Alias wie `opus` zeigt
immer auf die aktuelle Version, und wenn nichts gesetzt ist, wählt dein Konto eins für dich
(siehe <DocLink page="model-config" anchor="model-aliases">Modell-Aliase</DocLink>).

Starte eine Sitzung im Repo `sleeper` auf deine Art und sieh, was du bekommst:

<Lesson />

- **Wer das Modell wählt.** `/model` während der Sitzung schlägt `claude --model`, das schlägt die
  Variable `ANTHROPIC_MODEL`, und die schlägt `"model"` in einer Einstellungsdatei. Ist nichts davon
  gesetzt, gilt der Standard deines Kontos: Opus 5.6 bei den meisten Plänen
  (siehe <DocLink page="model-config" anchor="setting-your-model">Modell festlegen</DocLink>).
  `/model` speichert die Wahl außerdem als Standard für neue Sitzungen.
- **Das Fenster.** Aktuelle Modelle lesen bis zu 1M Tokens. Claude Code kompaktiert eine Sitzung
  trotzdem standardmäßig bei etwa 400K, weil danach jede weitere Anfrage kleiner ist. Opus 4.6 und
  Sonnet 4.6 haben 200K, außer du verlangst ihre Variante `[1m]`
  (siehe <DocLink page="model-config" anchor="extended-context">erweiterter Kontext</DocLink>).
- **Effort.** Wie viel das Modell überlegt, bevor es antwortet. Die aktuellen Modelle starten mit
  `medium`. Erhöhe auf `high`, wenn Randfälle wahrscheinlich sind, etwa bei einem Fehler in
  bestehendem Code, und senke auf `low` für eine Umbenennung. Einen Level, den das Modell nicht hat,
  führt es als den nächstniedrigeren aus
  (siehe <DocLink page="model-config" anchor="choose-an-effort-level">Effort-Level wählen</DocLink>).
  Bei den aktuellen Modellen lässt sich das Denken selbst nicht abschalten; mit dem Effort drehst du
  es herunter.
- **`opusplan`.** Plant im Plan-Modus mit Opus und wechselt zu Sonnet, um den Plan umzusetzen.

<TerminalTask
	start="claude --model sonnet --permission-mode default"
	prompt={terminal.line}
	expect="`/status` nennt das Modell: Sonnet 5.6, auf das der Alias `sonnet` zeigt, und der Kopf der Sitzung sagt, mit welchem Effort-Level sie läuft (medium). Mit `/model` siehst du die Auswahl mit den anderen Modellen; Esc schließt sie."
	instead="Zeigt `/status` Sonnet 5.5, ist dein Claude Code älter als v2.1.354, mit der die 5.6-Modelle kamen: Führe `claude update` aus. Zeigt es ein ganz anderes Modell, legt deine Organisation vielleicht einen Standard fest oder schränkt Modelle ein; `/status` zeigt auch dein Konto."
/>

<TryThis>

- Trag `haiku` in die Einstellungsdatei ein und starte mit `--model sonnet`. Welches Modell läuft,
  und warum?
- Starte mit `--model claude-opus-4-6` und `--effort xhigh`. Welcher Effort-Level läuft, und wo
  kompaktiert die Sitzung?
- Starte mit `--model opusplan`. Welches Modell schreibt den Plan, welches bearbeitet die Dateien?
- Mit einem Enterprise-Konto, ohne dass etwas gesetzt ist: Welches Modell bekommst du?

</TryThis>

Fang mit dem Standard an und wechsle, wenn die Arbeit es verlangt: ein kleineres Modell oder weniger
Effort für Routineschritte, mehr Effort für knifflige Fehler und Fable für Arbeit, die länger als
eine Sitzung dauert. `/status` sagt dir, was läuft.
