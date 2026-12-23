<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalCommand } from './examples.ts';
</script>

Ein Skill ist für eine Art von Aufgabe da. Soll **jede** Antwort einer Sitzung auf eine bestimmte
Art aussehen, kürzer, mit Erklärungen oder in einer ganz anderen Rolle, ist das ein Ausgabestil:
Anweisungen, die Claude Code mit jeder Anfrage mitschickt. Vier sind eingebaut (Proactive, Concise,
Explanatory, Learning), und Default ist gar keiner
(siehe <DocLink page="output-styles" anchor="built-in-output-styles">eingebaute Ausgabestile</DocLink>).
Dein eigener ist eine Markdown-Datei in `.claude/output-styles/`.

Das Repo `sleeper` hat einen: `Timetable`, der die Antwort zuerst in eine Tabelle setzt. Bearbeite
ihn, wähle ihn und sieh, wo er landet:

<Lesson />

- **Wählen.** `/output-style timetable` ignoriert die Groß- und Kleinschreibung und speichert deine
  Wahl in `.claude/settings.local.json`. Du kannst das Feld `outputStyle` auch selbst schreiben,
  aber dort muss der Name genau stimmen: `Timetable`. Ohne `name` im Frontmatter ist der Dateiname
  der Name des Stils
  (siehe <DocLink page="output-styles" anchor="change-your-output-style">Ausgabestil ändern</DocLink>).
- **Der System-Prompt.** Ein Stil fügt seine Anweisungen zu denen von Claude Code hinzu. Ein
  eigener Stil nimmt auch etwas weg: Im vollen System-Prompt fällt der Abschnitt weg, wie man
  Änderungen eingrenzt, Kommentare schreibt und die Arbeit prüft, außer du setzt
  `keep-coding-instructions: true`. Neuere Modelle, darunter `claude-opus-5-5`, starten mit einem
  kürzeren Prompt ohne diesen Abschnitt; dort ändert das Feld nichts.
  `CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT=0` holt den vollen zurück
  (siehe <DocLink page="output-styles" anchor="how-output-styles-work">wie Ausgabestile funktionieren</DocLink>).
- **Wo er steht.** Vor dem Start gewählt, ist der Stil Teil des System-Prompts. Während einer
  Sitzung gewechselt, kommt er als Nachricht, und deine nächste Nachricht ist die erste, die in ihm
  beantwortet wird. Der System-Prompt und alles davor bleiben, wie sie waren, also hält der
  Prompt-Cache
  (siehe <DocLink page="prompt-caching" anchor="changing-output-style">Ausgabestil wechseln</DocLink>).
  Eine Kompaktierung entfernt ihn nicht.
- **Wer ihm folgt.** Deine Unterhaltung und ein Fork, der beides erbt. Explore und deine eigenen
  Subagenten haben ihren eigenen System-Prompt und antworten wie vorher.
- **Was er nicht kann.** Ein Stil ist eine Anweisung, keine Garantie. Was Claude über das Projekt
  wissen soll, gehört in `CLAUDE.md`; was jedes Mal passieren muss, in einen Hook
  (siehe <DocLink page="output-styles" anchor="choose-between-an-output-style-and-other-features">zwischen
  Ausgabestil und anderen Funktionen wählen</DocLink>).

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalCommand}
	expect="Claude Code wechselt zu Timetable. Frag jetzt `Which routes do we run, and when do they leave?`: Die Antwort beginnt mit einer Tabelle von NT401, NT415 und NT432 mit ihren Abfahrtszeiten, danach folgen höchstens drei Sätze. `.claude/settings.local.json` enthält jetzt einen Eintrag `outputStyle`. Zurück geht es mit `/output-style default`."
	instead="Listet `/output-style` Timetable nicht, prüfe, ob du Claude Code im Ordner `sleeper` gestartet hast und ob `.claude/output-styles/timetable.md` existiert. Claude Code liest Stil-Dateien beim Start, also starte es neu, nachdem du eine angelegt oder geändert hast."
/>

<TryThis>

- Lösch die Zeile `keep-coding-instructions: true`. Was ändert sich im System-Prompt mit
  `claude-opus-5-5`, was mit `claude-sonnet-4-6`?
- Wähl den Stil über die Einstellung und tippe `timetable`. Welcher Stil ist aktiv, und was würde
  der Befehl aus demselben Namen machen?
- Wechsle ihn während der Sitzung. Wo landen die Anweisungen, und warum liest Claude den
  System-Prompt trotzdem aus dem Cache?
- Du lässt den Subagenten `fare-reviewer` eine Änderung prüfen. Kommt sein Bericht als Tabelle
  zurück?

</TryThis>

Ein Ausgabestil legt fest, wie Claude antwortet, für die ganze Sitzung und jede Runde darin. Halte
ihn bei Ton und Format, setze `keep-coding-instructions: true`, wenn Claude weiter wie gewohnt
programmieren soll, und überlass das Projektwissen `CLAUDE.md`.
