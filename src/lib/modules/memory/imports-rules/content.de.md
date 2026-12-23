<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Eine `CLAUDE.md` wächst mit dem Projekt. Zwei Werkzeuge halten sie in Form, und sie tun
Verschiedenes.

Ein **Import** holt eine andere Datei dazu. Schreib irgendwo in eine `CLAUDE.md` `@README.md`, und
Claude Code lädt diese Datei direkt nach der, die sie nennt. Der Pfad gilt relativ zur importierenden
Datei, `~/` beginnt in deinem Home-Verzeichnis, importierte Dateien können bis zu vier Schritte tief
weitere importieren, und ein `@` zwischen Backticks ist nur Text
(siehe <DocLink page="memory" anchor="import-additional-files">weitere Dateien importieren</DocLink>).
Importe helfen beim Ordnen, sparen aber keinen Kontext: Die importierte Datei lädt immer dann, wenn
die importierende lädt.

Eine **Regel** ist eine Markdown-Datei in `.claude/rules/`, ein Thema pro Datei. Ohne Frontmatter
lädt sie beim Start, wie `CLAUDE.md`. Mit einer `paths`-Liste im Frontmatter wartet sie, bis Claude
eine passende Datei liest, schreibt oder bearbeitet
(siehe <DocLink page="memory" anchor="path-specific-rules">pfadspezifische Regeln</DocLink>). Das
spart Kontext: Die Tarifregeln kosten nur in einer Sitzung Tokens, die die Tarife berührt. Die
Muster gelten relativ zu dem Ordner, der `.claude/` enthält, hier das Wurzelverzeichnis des Repos.

Das Repo `sleeper` hat zwei Regeln: `testing.md` ohne `paths` und `fares.md` für `src/fares.ts`,
`src/legacy/**` und `test/fares.test.ts`. In dieser Lektion importiert seine `CLAUDE.md` außerdem
das README, und deine `CLAUDE.local.md` importiert eine Notizdatei aus deinem Home-Verzeichnis.
Ändere eine der Dateien und lass Claude dann arbeiten.

<Lesson />

Was die Zeitleiste zeigt:

- **Das README lädt direkt nach `CLAUDE.md`**, beim Start, weil `CLAUDE.md` es importiert.
- **Deine Notizdatei lädt nicht.** Ein Import in einer Projektdatei, der aus dem Projekt
  hinauszeigt, wartet auf deine Freigabe. Beim ersten Start von Claude Code in so einem Projekt
  listet ein Dialog diese Dateien auf. Lehnst du ab, fragt er nicht wieder. Das schützt dich vor
  Dateien, die jemand anderes eingecheckt hat. Importe in deiner eigenen `~/.claude/CLAUDE.md` laden
  ohne Nachfrage.
- **`testing.md` lädt beim Start, `fares.md` wartet.** `src/routes.ts` zu lesen lädt nichts.
  `src/fares.ts` oder den alten Tarif zu lesen oder die Tariftests zu bearbeiten lädt sie, einmal.
  Das Frontmatter selbst erreicht Claude nie.

Regeln können auch persönlich sein: Dateien in `~/.claude/rules/` gelten in jedem Projekt und laden
vor den Regeln des Projekts
(siehe <DocLink page="memory" anchor="user-level-rules">Regeln auf Benutzerebene</DocLink>). Keine
der beiden Gruppen überschreibt die andere, also halte sie widerspruchsfrei.

Die `CLAUDE.md` des Starter-Repos importiert nichts, deine Sitzung startet also ohne den
Freigabedialog. Starte Claude Code im Ordner `sleeper` und führ `/context all` aus: Unter **Memory
files** stehen `CLAUDE.md` und `.claude/rules/testing.md`, aber nicht `fares.md`. Schick dann den
Prompt.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude liest `src/fares.ts` und antwortet 21 Cent. Führ `/context all` noch einmal aus: Unter **Memory files** steht jetzt auch `.claude/rules/fares.md`. Eine Datei zu lesen, die zu ihren `paths` passt, hat sie geladen."
	instead="Fehlt `fares.md`, prüf, ob Claude `src/fares.ts` mit dem Read-Tool geöffnet und nicht nur mit `grep` durchsucht hat. Fehlt auch `testing.md`, hast du nicht im Ordner `sleeper` gestartet."
/>

<TryThis>

- Ändere in `fares.md` `'src/legacy/**'` zu `'legacy/**'`. Welcher Aufruf lädt die Regel noch, und
  warum nicht der Tarif?
- Setz `@README.md` in `CLAUDE.md` zwischen Backticks. Was passiert mit dem README?
- Lösch das Frontmatter von `fares.md`, die Zeilen von `---` bis `---`. Wann lädt sie jetzt?

</TryThis>

Nutze Importe, damit eine `CLAUDE.md` lesbar bleibt, und Regeln mit `paths` für Anweisungen, die nur
in einem Teil des Codes zählen. Nur das Zweite spart Kontext.
