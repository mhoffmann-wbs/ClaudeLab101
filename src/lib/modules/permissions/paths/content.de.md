<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import Reach from './Reach.svelte';
	import { task } from './examples.ts';
</script>

Eine Bash-Regel passt auf den Text eines Befehls. Eine `Read`- oder `Edit`-Regel passt auf einen
Dateipfad, geschrieben als gitignore-Muster: `*` bleibt in einem Ordner, `**` geht über Ordner
hinweg, und ein Muster, das auf einen Ordner passt, passt auch auf alles darin. Was dabei oft
stolpern lässt, ist der Startpunkt eines Musters. Die Dokumentation nennt vier Formen
(siehe <DocLink page="permissions" anchor="how-path-patterns-match">wie Pfadmuster passen</DocLink>):

- `//etc/hosts` beginnt im Wurzelverzeichnis des Dateisystems.
- `~/.ssh/**` beginnt in deinem Home-Verzeichnis.
- `/src/**` beginnt am Ort der Einstellungsdatei: im Projektordner bei Projekt- und lokalen
  Einstellungen, aber in `~/.claude` bei deinen Benutzereinstellungen. Ein einzelner Schrägstrich ist
  **kein** absoluter Pfad.
- `src/**` oder `.env`, ohne Präfix, beginnt in dem Verzeichnis, in dem du Claude Code gestartet hast.

Das Repo `sleeper` hat jetzt ein zweites Projekt in sich, den Agentur-Export in
`tools/agency-export/`, mit eigenem `src/`-Ordner und eigener `.env`. Wähle unten eine Regel oder
schreib eine eigene und sieh, welche Dateien sie abdeckt.

<Lesson />

Drei Dinge, die du mitnehmen kannst:

- Ein bloßer Name wie `.env` passt in jeder Tiefe, also deckt `Read(.env)` beide `.env`-Dateien ab.
  Soll nur die oberste im Repo gemeint sein, verankere sie: `Read(/.env)`.
- `src/**` reicht in einer Deny- oder Ask-Regel weiter als in einer Allow-Regel. Als Allow-Regel
  deckt es nur das oberste `src/` ab. Als Deny-Regel jeden Ordner namens `src`, auch den des
  Agentur-Exports. Um jedes `src` zu erlauben, schreib `**/src/**`
  (siehe <DocLink page="permissions" anchor="how-deep-a-pattern-matches">wie tief ein Muster reicht</DocLink>).
- `Edit(/src/**)` in deinen Benutzereinstellungen deckt im Repo nichts ab. Dort heißt `/` nämlich
  `~/.claude`. Eine Benutzerregel, die in jedem Projekt gelten soll, beginnt mit `~/` oder `//`.

Nimm jetzt an, `Read(.env)` steht als Deny-Regel in den Projekteinstellungen. Das erreicht sie, und
das nicht:

<Reach />

Eine Read-Deny-Regel gilt für Claudes Datei-Tools: Read, Grep und Glob, und auch Edit und Write auf
demselben Pfad. In einem Bash-Befehl, den Claude Code analysieren kann, gilt sie außerdem für die
Dateien, die `cat`, `head`, `tail` und `sed` nennen. Sie greift nicht bei einem Befehl, der die
Datei liest, ohne sie zu nennen, etwa `grep -r` auf den Ordner, oder bei einem Programm, das Dateien
selbst öffnet, wie `node --env-file=.env`. So steht es in der Warnung
unter <DocLink page="permissions" anchor="what-read-and-edit-rules-cover">was Read- und Edit-Regeln
abdecken</DocLink>. Für eine Grenze, die für jedes Programm gilt, nimm die Sandbox.

Fürs Lesen gibt es noch eine Grenze: die Arbeitsverzeichnisse. Dateien in dem Verzeichnis, in dem du
gestartet hast, liest Claude ohne Nachfrage. Eine Datei außerhalb, etwa `~/.ssh/id_ed25519`, fragt
dich vorher, es sei denn, eine Allow-Regel deckt sie ab oder du nimmst ihren Ordner mit `--add-dir`
oder `permissions.additionalDirectories` dazu
(siehe <DocLink page="permissions" anchor="working-directories">Arbeitsverzeichnisse</DocLink>).

<TerminalTask
	start="claude --permission-mode default --settings lab/paths.json"
	prompt={task.prompt}
	expect="Claude versucht, `tools/agency-export/.env` zu lesen, und Claude Code lehnt ab: `Read(.env)` passt in jeder Tiefe. Versucht Claude es danach mit `cat`, wird auch das abgelehnt. Claude antwortet dann anhand der README oder sagt dir, dass es die Datei nicht öffnen kann."
	instead="Liest Claude die Werte mit `grep -r` oder einem Skript, hast du die Lücke von oben gesehen: Die Deny-Regel deckt nur Befehle ab, die die Datei nennen. Antworte **Nein**, wenn Claude Code dich fragt, ob so ein Befehl laufen darf."
/>

<TryThis>

- Wähle `Read(//etc/hosts)` und lösch einen der beiden Schrägstriche. Warum passt jetzt nichts mehr?
- Wähle `Edit(src/**)` und wechsle zwischen allow und deny. Welche Datei kommt und geht?
- Schreib `Read(*.env)`. Auf welche Dateien passt es? Auch auf `.env.example`?

</TryThis>

Schreib eine Pfadregel so, als schriebst du `.gitignore`, und prüf dann, wo sie beginnt. Für
Geheimnisse ist ein bloßer Name wie `.env` die bessere Wahl, weil er jede Kopie trifft. Und denk
daran: Eine Deny-Regel stoppt Claudes Tools, nicht jedes Programm, das ein Befehl startet.
