<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

In den letzten Modulen standen die Regeln immer in einer Datei. In der Praxis liest eine Sitzung
mehrere: deine eigene `~/.claude/settings.json`, die eingecheckte `.claude/settings.json` des
Projekts, daneben deine persönliche `.claude/settings.local.json`, was du mit `--settings` übergibst,
und auf einem verwalteten Rechner die Einstellungen deiner Organisation. Jede Datei hat einen
Geltungsbereich, also die Personen und Projekte, die sie erreicht
(siehe <DocLink page="settings" anchor="settings-files-and-who-they-affect">Einstellungsdateien und
wen sie betreffen</DocLink>).

Setzen zwei Dateien denselben Schlüssel, entscheiden zwei Regeln. Ein einzelner Wert wie `model` oder
`spinnerTipsEnabled` kommt von der höchsten Ebene, die ihn setzt: erst verwaltet, dann Kommandozeile,
dann Projekt lokal, dann geteiltes Projekt, dann Benutzer
(die <DocLink page="settings" anchor="settings-precedence">Rangfolge</DocLink>). Eine Liste wie
`permissions.allow` wird gar nicht überschrieben. Claude Code führt die Listen aller Dateien
zusammen, und danach entscheidet wie gehabt deny → ask → allow, egal aus welcher Datei eine Regel
stammt.

Hier sind die drei Dateien einer Sitzung im Repo `sleeper`. Deine Benutzerdatei erlaubt `git push`.
Die Projektdatei des Teams verbietet es und fragt vor Migrationen. Deine lokale Datei erlaubt die
Migrationen und versucht, in `bypassPermissions` zu starten. Ändere eine Datei, leg eine für eine
andere Ebene an oder nimm den Haken beim Vertrauen weg.

<Lesson />

Was der Stapel zeigt:

- **`spinnerTipsEnabled` kommt aus deiner lokalen Datei.** Benutzer setzt `false`, das Projekt
  überschreibt es mit `true`, und deine lokale Datei überschreibt das wieder mit `false`. Dafür ist
  die lokale Datei da: persönliche Ausnahmen in einem Projekt, ohne Commit.
- **`git push` wird abgelehnt, obwohl deine Benutzerdatei es erlaubt.** Alle drei Allow-Regeln
  gelten, aber Deny-Regeln werden zuerst geprüft. Ein Deny von irgendeiner Ebene schlägt also ein
  Allow von jeder anderen
  (siehe <DocLink page="permissions" anchor="settings-precedence">wie Regeln zusammenkommen</DocLink>).
  Auch eine höhere Ebene hilft einer Allow-Regel nicht.
- **`npm run db:migrate` fragt weiter.** Deine lokale Allow-Regel ist da, aber die Ask-Regel des
  Projekts kommt zuerst. „Yes, and don't ask again“ bei einer Nachfrage speichert genau so eine
  lokale Allow-Regel. Deshalb kann ein Befehl weiter fragen, obwohl du das gewählt hast.
- **Die Sitzung startet in `default`.** Projekt- und lokale Dateien können dich nicht in
  `bypassPermissions` oder `auto` starten lassen; das können nur deine Benutzerdatei, verwaltete
  Einstellungen oder `--permission-mode`
  (siehe <DocLink page="settings" anchor="a-value-you-set-is-ignored">ein gesetzter Wert wird
  ignoriert</DocLink>).
- **Nimm den Haken beim Vertrauen weg**, und `npm test` fragt: Allow-Regeln aus der eingecheckten
  Projektdatei warten, bis du dem Ordner vertraust. Ihre Deny- und Ask-Regeln gelten sofort, und
  deine lokale Datei zählt als deine eigene.

Welche Dateien eine echte Sitzung geladen hat, zeigt `/status`: Die Zeile `Setting sources` listet
sie auf, und `--settings` erscheint dort als `Command line arguments`. `/permissions` listet jede
Regel, die gilt.

Leg für die Terminal-Aufgabe im Ordner `sleeper` von Hand `.claude/settings.local.json` mit diesem
Inhalt an:

<pre><code>{task.local}</code></pre>

Starte Claude Code dann mit `lab/settings-files.json`, die denselben Befehl verbietet:

<pre><code>{task.cli}</code></pre>

<TerminalTask
	start="claude --permission-mode default --settings lab/settings-files.json"
	prompt={task.prompt}
	expect="Claude Code lehnt `npm test` ab: Die Deny-Regel von der Kommandozeile schlägt die Allow-Regel in deiner lokalen Datei. Führ `/status` aus: `Setting sources` nennt `Project local settings` und `Command line arguments`. `/permissions` zeigt beide Regeln. Lösch danach `.claude/settings.local.json`, denn spätere Aufgaben gehen davon aus, dass sie fehlt."
	instead="Laufen die Tests, hat Claude Code die Lab-Datei nicht geladen: Prüf, ob du es im Ordner `sleeper` mit `--settings` gestartet hast. Versucht Claude danach direkt `node --test`, fragt Claude Code dich, weil keine Regel diesen Befehl abdeckt. Antworte mit **No**."
/>

<TryThis>

- Verschieb `"defaultMode": "bypassPermissions"` aus der lokalen Datei in die `permissions` der
  Benutzerdatei. In welchem Modus startet die Sitzung jetzt, und welche Aufrufe laufen trotzdem
  nicht von allein?
- Schreib `{ "allowManagedPermissionRulesOnly": true }` in die verwaltete Datei. Was passiert mit
  `Read(.env)`, und warum?
- Setz in der lokalen Datei ein Komma hinter die letzte Allow-Regel. Welches
  `spinnerTipsEnabled` gilt jetzt?

</TryThis>

Leg eine Einstellung dort ab, wo ihr Geltungsbereich passt: Team-Regeln in die eingecheckte
Projektdatei, deine eigenen Ausnahmen in die lokale Datei, Vorlieben für alle Projekte in deine
Benutzerdatei. Einzelne Werte kommen von der höchsten Datei, die sie setzt, Regeln addieren sich,
und ein Deny aus irgendeiner Datei hält.
