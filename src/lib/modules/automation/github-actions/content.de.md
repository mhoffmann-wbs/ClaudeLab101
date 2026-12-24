<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Die Claude Code GitHub Action führt Claude Code in einem Workflow deines Repositorys aus. Erwähn
`@claude` in einem Issue oder einem Pull Request, und Claude arbeitet auf einem Runner: Es liest den
Code, pusht einen Branch und antwortet in einem Kommentar. Zwei Dinge entscheiden, ob ein Kommentar
so weit kommt: die Workflow-Datei und die eigenen Prüfungen der Action, wer den Kommentar
geschrieben hat.

Das Team von `sleeper` hat den Workflow aus der Doku für `@claude`-Erwähnungen übernommen
(siehe <DocLink page="github-actions" anchor="respond-to-@claude-mentions">auf
@claude-Erwähnungen reagieren</DocLink>). Sechs Kommentare kommen an. Ändere den Workflow und sieh,
welche davon Claude starten:

<Lesson />

- **Zwei Filter, bevor Claude etwas liest.** Das `if:` des Jobs verhindert, dass Runner für
  Kommentare ohne `@claude` starten; GitHubs `contains()` ignoriert Groß- und Kleinschreibung.
  Danach sucht die Action die Trigger-Phrase als ganzes Wort: `/claude` und `@claude-bot` zählen
  nicht
  (siehe <DocLink page="github-actions" anchor="claude-not-responding-to-@claude-commands">Claude
  reagiert nicht</DocLink>).
- **Wer einen Lauf auslösen darf.** Bei Issue- und Pull-Request-Ereignissen braucht die Person
  Schreibzugriff auf das Repository. `allowed_non_write_users` lässt namentlich genannte Personen
  zu, und zwar nur zusammen mit einem eigenen `github_token`. Ein Bot wird abgewiesen, außer
  `allowed_bots` nennt ihn, damit Bots Claude nicht in einer Schleife auslösen
  (siehe <DocLink page="github-actions" anchor="who-can-trigger-runs">wer Läufe auslösen
  kann</DocLink>).
- **Interaktiver oder Automatisierungsmodus.** Ohne die Eingabe `prompt` beantwortet Claude den
  Kommentar, der es erwähnt. Mit ihr führt Claude den Prompt bei jedem Ereignis aus, das der
  Workflow durchlässt, mit oder ohne Erwähnung
  (siehe <DocLink page="github-actions" anchor="interactive-and-automation-modes">interaktiver und
  Automatisierungsmodus</DocLink>).
- **CI auf Claudes Commits.** Ohne `github_token` arbeitet die Action als Claude-GitHub-App, und
  dein CI läuft auf ihren Pushes. GitHub löst keine Workflows für Commits mit dem Standard-Token
  `GITHUB_TOKEN` aus, also bringt dieses Token dein CI zum Schweigen
  (siehe <DocLink page="github-actions" anchor="ci-not-running-on-claude’s-commits">CI läuft
  nicht</DocLink>). Die Anmeldung als App braucht außerdem `id-token: write`.

Um die Action wirklich zu installieren, brauchst du Adminzugriff auf ein GitHub-Repository und
`/install-github-app`. Lass Claude die Workflow-Datei zuerst im Starter-Repo schreiben:

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude fragt, bevor es `.github/workflows/claude.yml` anlegt. Die Datei hört auf `issue_comment` und `pull_request_review_comment`, hat das `if:` des Jobs mit `@claude`, `id-token: write` unter `permissions` und einen Schritt `anthropics/claude-code-action@v1`, der `ANTHROPIC_API_KEY` aus den Secrets liest, ohne `github_token`. Claude sagt, dass Autoren Schreibzugriff brauchen und Bots abgewiesen werden und dass `ci.yml` auf Claudes Pull Requests läuft, weil es auf `pull_request` hört."
	instead="Wenn Claude eine Zeile `github_token` einfügt, frag, was sie mit CI auf Claudes Commits macht. Um den Workflow auszuprobieren, push das Starter-Repo in ein eigenes Repository und führ dort in einer Sitzung `/install-github-app` aus. Sonst lösch die Datei."
/>

<TryThis>

- Lena hat nur Lesezugriff und möchte, dass Claude Linz hinzufügt. Welche zwei Eingaben lassen
  Lena zu? Was passiert danach mit CI auf Claudes Commits?
- `renovate[bot]` bittet Claude, die Lockfile zu aktualisieren. Was lässt den Bot durch?
- Schreib einen Prompt in `prompt`. Welche Kommentare starten Claude jetzt? Entfern dann das `if:`
  des Jobs. Welcher kommt dazu?

</TryThis>

Die Workflow-Datei entscheidet, welche Ereignisse einen Runner starten; die Action entscheidet,
wessen Kommentar Claude bekommt. Lass das `if:` und die Standard-Anmeldung so, wie die Doku sie
zeigt, und erweitere den Zugang namentlich mit `allowed_non_write_users` und `allowed_bots`.
