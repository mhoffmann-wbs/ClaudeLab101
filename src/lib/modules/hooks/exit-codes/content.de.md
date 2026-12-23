<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Ein Hook antwortet mit seinem **Exit-Code** und mit dem, was er ausgibt. Claude Code unterscheidet drei
Arten von Ergebnis
(siehe <DocLink page="hooks" anchor="exit-code-output">Ausgabe nach Exit-Code</DocLink>):

- **Exit 0** ist Erfolg. Steht auf stdout ein JSON-Objekt, gelten seine Felder; einfacher Text ist
  auch in Ordnung.
- **Exit 2** ist ein blockierender Fehler. Bei einem Event, das blockieren kann, stoppt die Aktion,
  und dein stderr ist die Begründung.
- **Jeder andere Exit-Code**, oder JSON, das sich nicht lesen lässt, ist ein nicht blockierender
  Fehler. Du siehst einen Hinweis „hook failed“, und die Aktion läuft weiter.

Ein `PreToolUse`-Hook kann auch per JSON entscheiden: `permissionDecision` mit `allow`, `ask` oder
`deny`
(siehe <DocLink page="hooks" anchor="pretooluse-decision-control">Entscheidungen bei PreToolUse</DocLink>).
Deine Berechtigungsregeln ersetzt er aber nicht: Eine Deny-Regel lehnt ab und eine Ask-Regel fragt,
egal was der Hook sagt, und ein blockierender Hook stoppt den Aufruf, bevor überhaupt eine Regel
geprüft wird
(siehe <DocLink page="permissions" anchor="precedence-among-rules-hooks-and-mods">Regeln, Hooks und
Mods</DocLink>).

Hier erlaubt das Projekt `npm test`, fragt vor `npm run db:migrate` und verbietet das Lesen von
`.env`. Ein `PreToolUse`-Hook auf `Bash|Read` gibt eine von zehn Antworten. Wähl eine Antwort, um zu
sehen, wie Claude Code sie liest.

<Lesson />

Was die Matrix zeigt:

- **Exit 1 ändert nichts.** Der Aufruf läuft weiter, als gäbe es keinen Hook. Ein Hook, der etwas
  durchsetzen soll, muss mit 2 enden: Ein Skript, das mit Exit 1 abstürzt, lässt den Aufruf durch.
- **Exit 2 schlägt das JSON.** Selbst `"permissionDecision": "allow"` lässt keinen Aufruf durch, wenn
  der Hook mit 2 endet. Bei Exit 1 entscheidet gültiges JSON allein, und der Exit-Code zählt nicht.
- **Das Allow eines Hooks spart nur die Abfrage.** `git push origin main`, für das keine Regel gilt,
  läuft ohne Abfrage. `npm run db:migrate` fragt trotzdem, wegen seiner Ask-Regel, und `.env` bleibt
  abgelehnt, wegen der Deny-Regel.
- **Das Ask eines Hooks** macht selbst aus `npm test`, das eine Allow-Regel abdeckt, eine Abfrage.
- **`additionalContext`** entscheidet nichts. Der Text geht neben dem Aufruf an Claude.

Exit 2 bedeutet bei jedem Event etwas anderes
(siehe <DocLink page="hooks" anchor="exit-code-2-behavior-per-event">Exit-Code 2 je Event</DocLink>).
Bei `PostToolUse` ist das Tool schon gelaufen, Claude bekommt nur dein stderr. Bei `Stop` arbeitet
Claude weiter, und bei `SessionStart` siehst nur du die Meldung.

<TerminalTask
	start="HOOK_REPLY=allow claude --settings lab/exit-codes.json --permission-mode default"
	prompt={task.prompt}
	expect="`.claude/hooks/reply.ts` antwortet auf jeden Aufruf mit `allow`. `npm run seatmap 3` läuft ohne Abfrage, obwohl keine Regel es erlaubt. Danach fragt Claude Code vor `npm run db:migrate`: Die Ask-Regel gilt trotz des Allow vom Hook. Antworte mit No."
	instead="Fragt auch der Sitzplan, ist der Hook nicht gelaufen: Prüf `/hooks` und starte `claude` im Repo-Ordner, damit `$CLAUDE_PROJECT_DIR` darauf zeigt. Für eine andere Antwort beende die Sitzung und starte neu mit `HOOK_REPLY=block`, `ask`, `deny` oder `fail`."
/>

<TryThis>

- Bei welchen zwei Antworten läuft `git push origin main` ohne Abfrage? Warum unterscheidet sich der
  Exit-Code?
- Warum bleibt `Read(.env)` in jeder Zeile abgelehnt?
- Ein Hook kann den Aufruf auch mit `updatedInput` umschreiben. Wenn er aus `git push origin main`
  `npm test` macht, was entscheiden die Regeln, und warum?

</TryThis>

Nimm Exit 2, wenn ein Hook etwas stoppen soll. Nimm JSON, wenn er genauer antworten soll: fragen,
freigeben oder Kontext ergänzen. Harte Grenzen gehören weiter in Deny-Regeln, die kein Hook aufhebt.
