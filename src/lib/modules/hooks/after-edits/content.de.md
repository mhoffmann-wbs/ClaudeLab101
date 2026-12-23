<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Zwei Momente lohnen in fast jedem Projekt einen Hook. **Nach einer Änderung** kann ein
`PostToolUse`-Hook die Datei formatieren oder ihre Tests laufen lassen. Das erste Beispiel der
Dokumentation lässt Prettier über jede Datei laufen, die Claude ändert
(siehe <DocLink page="hooks-guide" anchor="auto-format-code-after-edits">Code nach Änderungen
automatisch formatieren</DocLink>). **Bevor Claude aufhört**, kann ein `Stop`-Hook prüfen, ob die
Arbeit wirklich fertig ist.

Rückgängig machen kann keiner von beiden etwas: Die Änderung ist schon passiert. Aber beide können
antworten. Ein `PostToolUse`-Hook, der blockiert, setzt seine Begründung neben das Ergebnis des Tools,
sodass Claude sie vor seinem nächsten Schritt liest
(siehe <DocLink page="hooks" anchor="posttooluse-decision-control">Entscheidungen bei
PostToolUse</DocLink>). Ein `Stop`-Hook, der blockiert, lässt Claude weiterarbeiten, mit deiner
Begründung als nächster Anweisung
(siehe <DocLink page="hooks" anchor="stop-decision-control">Entscheidungen bei Stop</DocLink>).

Ein Detail entscheidet, ob Claude von einem Fehler erfährt: `node --test` endet mit Exit 1, wenn ein
Test fehlschlägt, und Exit 1 ist ein nicht blockierender Fehler. Du würdest einen Hinweis sehen,
Claude nicht. Deshalb lässt `.claude/hooks/run-tests.ts` im Starter-Repo die Tests laufen und macht
aus einem Fehler Exit 2, mit dem Ende der Testausgabe auf stderr.

Hier fügt Claude Liegewagen-Tarife hinzu. Das bricht einen Test in `test/fares.test.ts`, der noch
erwartet, dass Liegewagen keinen Tarif haben. Schalt die beiden Hooks ein und aus:

<Lesson />

- **Keine Hooks:** Claude wird fertig und sagt dir das. Den kaputten Test musst du selbst finden.
- **`PostToolUse`:** Der Fehler kommt direkt nach der Änderung zurück. Claude liest den Test,
  repariert ihn und sagt erst dann, dass es fertig ist.
- **`Stop`:** Claude sagt, es sei fertig, der Hook lässt die Tests laufen und blockiert, und Claude
  arbeitet weiter. Das findet den Fehler auch, aber erst am Ende.
- **Beide:** Der `PostToolUse`-Hook findet ihn zuerst, und der `Stop`-Hook findet nichts mehr und
  lässt Claude aufhören.

Ein `Stop`-Hook, der immer blockiert, würde Claude endlos weiterarbeiten lassen. Claude Code bricht das
nach acht Fortsetzungen in Folge ab, aber dein Hook sollte früher aufhören: Seine Eingabe enthält
`stop_hook_active: true`, wenn Claude schon wegen eines Stop-Hooks weitermacht, und `run-tests.ts`
lässt Claude dann aufhören (siehe <DocLink page="hooks" anchor="stop">Stop</DocLink>).

<TerminalTask
	start="claude --settings lab/after-edits.json --permission-mode acceptEdits"
	prompt={task.prompt}
	expect="Claude ändert `src/fares.ts`. Unter der Änderung siehst du, dass der `PostToolUse`-Hook blockiert hat, mit dem fehlschlagenden Test `couchettes have no fare yet`. Danach ändert Claude unaufgefordert `test/fares.test.ts` und hört mit grünen Tests auf. Führ danach `git diff` aus: Beide Dateien sind geändert."
	instead="Wenn Claude selbst `npm test` startet, bevor der Hook etwas sagen kann, ist das Ergebnis dasselbe, nur auf anderem Weg gefunden. Bleibt die Testdatei unverändert, prüf mit `/hooks`, ob beide Hooks da sind. Mit `git checkout src test` fängst du von vorn an."
/>

<TryThis>

- Schalt beide Hooks aus. Was sagt dir Claude, und was bleibt kaputt?
- Schalt nur `Stop` ein. Wann erfährt Claude vom Fehler, und was hat es dir bis dahin schon gesagt?
- Wie oft läuft `run-tests.ts` in dieser Sitzung, wenn beide Hooks an sind?

</TryThis>

Leg die schnelle Prüfung auf `PostToolUse`, damit die Rückmeldung kommt, während Claude noch an der
Datei arbeitet. Leg die Schlussprüfung auf `Stop` und lass sie zurücktreten, wenn `stop_hook_active`
gesetzt ist. In beiden Fällen sorgt Exit 2 dafür, dass Claude zuhört.
