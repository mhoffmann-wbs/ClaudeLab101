<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Wenn du Claude immer wieder dieselbe Art Nebenaufgabe mit denselben Anweisungen gibst, schreib einen
Subagenten dafür. Ein Subagent ist eine Markdown-Datei: YAML-Frontmatter oben, der System-Prompt
darunter (siehe <DocLink page="sub-agents" anchor="write-subagent-files">Subagenten-Dateien
schreiben</DocLink>). Pflicht sind nur `name` und `description`, und Claude liest die `description`,
um zu entscheiden, wann es ihn einsetzt. Leg ihn in `.claude/agents/` für das Projekt ab oder in
`~/.claude/agents/` für alle deine Projekte.

Das `sleeper`-Repo hat einen: `fare-reviewer`, der Tarifänderungen prüft. Was du schreibst und was der
Subagent bekommt, ist nicht immer dasselbe. Bearbeite die Datei und sieh, was Claude Code daraus macht:

<Lesson />

- **Welche Datei.** Haben zwei Dateien denselben `name`, gewinnt der stärkere Ort: verwaltete
  Einstellungen, dann `--agents`, dann `.claude/agents/`, dann `~/.claude/agents/`
  (siehe <DocLink page="sub-agents" anchor="choose-the-subagent-scope">Geltungsbereich</DocLink>).
  Eine Datei ohne `name` oder `description` oder mit kaputtem YAML wird übersprungen, und die nächste
  mit diesem Namen übernimmt.
- **Welche Felder.** Feldnamen müssen genau stimmen; `disallowed-tools` statt `disallowedTools` wird
  ohne Fehler ignoriert
  (siehe <DocLink page="sub-agents" anchor="supported-frontmatter-fields">Frontmatter-Referenz</DocLink>).
- **Welche Tools.** `tools` ist eine Erlaubnisliste, `disallowedTools` eine Sperrliste, die zuerst
  gilt. Manche Tools bekommt kein Subagent, etwa `AskUserQuestion`, und ein Subagent im Hintergrund,
  dem Standard, verliert die meisten eingebauten Tools außerhalb einer festen Liste. `Bash` in der
  Liste heißt, dass der Subagent Dateien über die Shell trotzdem ändern kann
  (siehe <DocLink page="sub-agents" anchor="restrict-which-tools-a-subagent-can-use">Tools
  einschränken</DocLink>).
- **Welcher Modus.** `permissionMode` zählt nur, solange deine Sitzung in `default` oder `dontAsk`
  ist. In `acceptEdits` oder `bypassPermissions` läuft der Subagent in deinem Modus, und im
  Plan-Modus bleibt er im Plan-Modus
  (siehe <DocLink page="sub-agents" anchor="permission-modes">Berechtigungsmodi</DocLink>).
- **Welches Modell.** `model: sonnet` lässt ihn auf Sonnet laufen; ohne das Feld läuft er auf dem
  Modell deiner Sitzung.

Um ihn selbst aufzurufen, nenn ihn im Prompt („use the fare-reviewer subagent …“) oder erwähne ihn
als `@agent-fare-reviewer`
(siehe <DocLink page="sub-agents" anchor="invoke-subagents-explicitly">Subagenten ausdrücklich
aufrufen</DocLink>). Claude Code bemerkt eine neue oder geänderte Datei in `.claude/agents/` binnen
weniger Sekunden; ein Neustart ist nicht nötig.

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Das Transkript zeigt eine Zeile `fare-reviewer(…)` mit der Aufgabe, die Claude geschrieben hat. Der Prüfer liest `src/fares.ts` und `src/legacy/tariff.cjs` und meldet unter anderem, dass Liegewagen keinen Tarif haben. Er ändert keine Datei: Er läuft im Plan-Modus und hat kein `Edit` und kein `Write`."
	instead="Antwortet Claude ohne eine Zeile `fare-reviewer`, prüf, ob `.claude/agents/fare-reviewer.md` in dem Ordner liegt, in dem du gestartet hast, und frag noch einmal mit „Use the fare-reviewer subagent to …“."
/>

<TryThis>

- Ergänz im Frontmatter eine Zeile `disallowed-tools: Bash`. Verliert der Prüfer `Bash`?
- Stell deine Sitzung auf `acceptEdits`. In welchem Modus läuft der Prüfer jetzt, und warum?
- Lösch die Zeile `description` und hak dann die Datei auf Nutzerebene an. Welche Datei nimmt Claude
  Code?

</TryThis>

Schreib die `description` für Claude, halt `tools` so kurz, wie die Aufgabe es erlaubt, und prüf das
Ergebnis statt der Datei: Der Geltungsbereich, der Modus deiner Sitzung und der Hintergrund-Filter
reden alle mit.
