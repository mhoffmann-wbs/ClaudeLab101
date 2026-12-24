<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Claude liest und schreibt **Tokens**: Textstücke von grob vier Zeichen englischem Text. Das Modell
merkt sich zwischen zwei Anfragen nichts, also trägt jede Anfrage, die Claude Code schickt, den ganzen
Kontext noch einmal: den Systemprompt mit den Tool-Definitionen, deine `CLAUDE.md` und das bisherige
Gespräch. Und ein Prompt besteht aus mehreren Anfragen. Jedes Mal, wenn Claude ein Tool aufruft, geht
das Ergebnis in einer neuen Anfrage zurück ans Modell.

Ohne **Prompt-Caching** würde das schnell teuer. Die API vergleicht den Anfang jeder Anfrage, das
Präfix, mit dem, was sie gerade eben verarbeitet hat. Der passende Teil wird zu einem Bruchteil des
Eingabepreises aus dem Cache gelesen, und nur der neue Teil wird verarbeitet und in den Cache
geschrieben
(siehe <DocLink page="prompt-caching" anchor="how-the-cache-is-organized">wie der Cache aufgebaut
ist</DocLink>).

Hier sind zwei Prompts im Repo `sleeper` auf Opus 5.6. Die Dateigrößen stammen aus dem Starter-Repo,
die übrigen Zahlen sind beispielhaft. Die Preise sind API-Listenpreise. Mit einem Abo zählen dieselben
Tokens stattdessen gegen die Limits deines Plans. Wähle dein Konto und was du zwischen den beiden
Prompts tust:

<Lesson />

Was die Sitzung zeigt:

- **Zwei Prompts, acht Anfragen.** Der Kontext endet bei etwa 11K Tokens, aber die Anfragen haben
  zusammen über 60K Eingabe-Tokens geschickt, weil jede alles noch einmal schickt. Deshalb kostet
  auch eine kurze Frage spät in einer langen Sitzung das ganze Gespräch
  (siehe <DocLink page="costs" anchor="why-usage-climbs-in-a-long-session">warum die Nutzung in
  einer langen Sitzung steigt</DocLink>).
- **Der Cache trägt die Wiederholungen.** Jede Anfrage liest die vorige aus dem Cache. Auf Opus 5.6
  kostet ein Lesen aus dem Cache ein Zwanzigstel des Eingabepreises; Schreiben kostet mehr als
  normale Eingabe (1,25× für einen Fünf-Minuten-Cache, 2× für einen Ein-Stunden-Cache). Ohne Cache
  kostet dieselbe Sitzung etwa doppelt so viel.
- **Ausgabe ist die teure Sorte.** Unter 4 % der Tokens sind Ausgabe, aber sie machen etwa ein
  Drittel der Kosten aus: Ausgabe kostet fünfmal so viel wie Eingabe. Denken zählt als Ausgabe, und
  mit der Effort-Stufe drehst du es hoch oder herunter.
- **Der Vergleich ist exakt.** Claude Code stellt an den Anfang, was sich selten ändert: Systemprompt
  und Tools, dann den Projektkontext, dann das Gespräch. Neues kommt ans Ende. Eine Änderung weit
  vorn berechnet alles danach neu.

Manche Aktionen lassen die nächste Anfrage den Cache neu beginnen
(siehe <DocLink page="prompt-caching" anchor="actions-that-invalidate-the-cache">Aktionen, die den
Cache ungültig machen</DocLink>):

- **Eine Pause, länger als die Cache-Lebensdauer.** Der Cache verfällt nach einer Zeit ohne Anfragen:
  eine Stunde mit einem Claude-Abo innerhalb der Nutzung deines Plans, fünf Minuten mit einem
  API-Schlüssel. Jede Anfrage, die ihn liest, startet die Uhr neu
  (siehe <DocLink page="prompt-caching" anchor="cache-lifetime">Cache-Lebensdauer</DocLink>).
- **Ein anderes Modell.** Jedes Modell hat seinen eigenen Cache, also schreibt die erste Anfrage nach
  `/model` alles neu. Solange der Cache warm ist, lässt Claude Code dich den Wechsel bestätigen.
- **Eine Effort-Änderung, auf älteren Modellen.** Opus, Sonnet und Haiku ab 5.5 und Fable ab 5.1
  behalten den Cache, wenn du mit Abo oder API-Schlüssel `/effort` änderst. Ältere Modelle fangen neu
  an.
- **Komprimieren.** `/compact` schickt eine weitere Anfrage, die das Gespräch aus dem Cache liest und
  eine Zusammenfassung schreibt, und die ist Ausgabe. Danach kommt nur noch der Systemprompt aus dem
  Cache. Das lohnt sich, wenn der Kontext, den du loswirst, groß ist und du ihn nicht mehr brauchst;
  `/clear` kostet nichts.

Dateien bearbeiten, `CLAUDE.md` mitten in der Sitzung ändern, den Berechtigungsmodus wechseln und
Skills aufrufen behalten den Cache: Sie lassen das Präfix, wie es ist, oder hängen ans Ende an.

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminal.prompt}
	expect="Claude liest `src/fares.ts` und erklärt den Preis. Führe `/usage` aus. Unter **Session** listet `Usage by model` Eingabe-, Ausgabe-, Cache-Lese- und Cache-Schreib-Tokens, und die Zeile `Prompt cache (main)` zeigt die bisherigen Anfragen und den Anteil der Eingabe-Tokens aus dem Cache. Stell eine Nachfrage (`Which test covers it?`) und führe `/usage` noch einmal aus: Der Anteil aus dem Cache ist gestiegen. Führe jetzt `/model` aus, wähle Sonnet und drück `s`, um nur für diese Sitzung zu wechseln. Claude Code fragt nach einer Bestätigung, weil der Cache warm ist. Bestätige, stell noch eine Frage, und `/usage` zählt einen Fehltreffer (miss)."
	instead="Fehlt die Zeile `Prompt cache (main)`, ist dein Claude Code älter als v2.1.251: Führe `claude update` aus. Mit Pro, Max und Ultra ist die Zeile `Estimated cost` nicht deine Rechnung; sie bepreist die Tokens zu API-Listenpreisen."
/>

<TryThis>

- Mach die 15-Minuten-Pause, erst mit einem Abo, dann mit einem API-Schlüssel. Welche Anfrage fängt
  den Cache neu an, und was kostet sie im Vergleich zur selben Anfrage mit warmem Cache?
- Wechsle zwischen den Prompts mit `/model sonnet`. Sonnet kostet pro Token halb so viel. Wird der
  zweite Prompt billiger?
- Führe zwischen den Prompts `/effort high` aus. Übersteht der Cache das auf Opus 5.6?
- Führe zwischen den Prompts `/compact` aus. Was kostet das Komprimieren hier, und wann würde es sich
  lohnen?

</TryThis>

Jede Anfrage bezahlt den ganzen Kontext, also ist ein kleinerer Kontext in jeder Runde billiger, und
der Cache hält die Wiederholungen günstig, solange das Präfix bleibt, wie es ist. Wähle Modell und
Effort am Anfang, komprimiere an einer natürlichen Pause und nimm `/clear` zwischen Aufgaben, die
nichts miteinander zu tun haben
(siehe <DocLink page="costs" anchor="reduce-token-usage">Token-Nutzung reduzieren</DocLink>).
