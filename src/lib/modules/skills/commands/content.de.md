<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import Met from './Met.svelte';
	import { terminal } from './examples.ts';
</script>

Ein Dutzend Befehle hast du inzwischen benutzt: `/context`, um das Fenster zu sehen, `/rewind` zum
Zurücknehmen, `/diff` vor einem Commit. Ein Befehl steuert Claude Code selbst, statt Claude um etwas
zu bitten, und er zählt nur am **Anfang** deiner Nachricht. Was nach dem Namen folgt, sind seine
Argumente: `/compact keep the fare decisions` komprimiert mit diesem Schwerpunkt, `please /compact`
dagegen ist ein gewöhnlicher Prompt an Claude (siehe die <DocLink page="commands">Befehlsreferenz</DocLink>).

Die meisten Befehle sind eingebaut: Claude Code führt feste Logik aus. Einige sind **mitgelieferte
Skills**, in der Tabelle der Doku mit _Skill_ markiert: `/code-review` und `/doctor` geben Claude
einen Prompt, und Claude erledigt die Arbeit mit seinen Tools
(siehe <DocLink page="skills" anchor="bundled-skills">mitgelieferte Skills</DocLink>). Deine eigenen
Skills funktionieren genauso; darum geht es im nächsten Modul.

Tippe `/`, und das Menü filtert mit. Es hebt den obersten Vorschlag hervor, wenn deine Buchstaben auf
einen Namen oder Alias passen, von dessen Anfang oder von einem Wort darin, und es ignoriert `-`,
`_` und `:`. Enter führt aus, was hervorgehoben ist. Nach einem Tippfehler ist nichts hervorgehoben,
und Enter meldet _Unknown command_. Ein paar Befehle wie `/heapdump` bleiben aus dem Menü, bis du
den vollen Namen tippst
(siehe <DocLink page="commands" anchor="how-the-command-menu-matches-what-you-type">wie das Menü
passt</DocLink>). Tippe ins Feld und sieh zu, was das Menü zeigt und was Enter täte:

<Lesson />

Schickst du einen Befehl, während Claude noch arbeitet, stellt Claude Code ihn zurück und führt ihn
aus, wenn der Zug endet. Manche laufen sofort, etwa `/status`, `/tasks` und `/usage`. Das
Menü oben enthält nur die Befehle, die diese App benutzt hat, und ein paar, die die Doku als Beispiel
nimmt; deins listet viel mehr, und nicht jeder Befehl erscheint in jedem Plan und auf jeder
Plattform.

Hier sind die, die du bisher kennst, so gruppiert, wie die Doku eine Sitzung durchgeht
(siehe <DocLink page="commands" anchor="commands-across-a-typical-workflow">Befehle in einem
typischen Arbeitsablauf</DocLink>):

<Met />

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminal.line}
	expect="Während du `/clera` tippst, hebt das Menü nichts hervor, listet aber `/clear` weiter. Enter antwortet mit `Unknown command`, und nichts wird geleert. Tippe jetzt `/new` und halte vor Enter an: Das Menü hebt `/clear` hervor, das es über den Alias gefunden hat."
	instead="Hebt `/clera` den Befehl `/clear` hervor, ist dein Claude Code älter als v2.1.236, mit der diese Menüregeln kamen. `claude --version` sagt es dir."
/>

<TryThis>

- Tippe `/undo`. Welchen Befehl führt Enter aus?
- Setz den Haken bei „Claude antwortet gerade“ und probier `/context` und `/status`. Welcher wartet,
  bis der Zug endet?
- Schick `please /compact`. Komprimiert Claude Code irgendetwas?

</TryThis>

Befehle steuern die Sitzung, Prompts steuern Claude. Setz den Befehl an den Anfang, gib ihm seine
Argumente in derselben Zeile, und wenn das Menü nichts hervorhebt, such den Tippfehler, bevor du
Enter drückst.
