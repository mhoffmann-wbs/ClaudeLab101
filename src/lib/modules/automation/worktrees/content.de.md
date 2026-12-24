<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Zwei Claude-Code-Sitzungen in einem Checkout bearbeiten dieselben Dateien. Ein git-Worktree gibt
der zweiten Sitzung ein eigenes Verzeichnis und einen eigenen Branch, mit derselben
Repository-Geschichte. `claude --worktree <name>` legt einen an und startet Claude darin, und
solange die Sitzung läuft, hält Claude Code sie aus deinem Haupt-Checkout heraus.

Du steckst in `sleeper` mitten in einer Tarifänderung: ein Commit, den du noch nicht gepusht hast,
und eine Änderung an `src/fares.ts`, die du noch nicht committet hast. Dann kommt ein Fehler im
Sitzplan herein. In einem zweiten Terminal startest du `claude -w seatmap-fix`. Ändere den Start,
die Datei `.worktreeinclude` und das Ende der Sitzung, und sieh, was der Worktree bekommt und was
Claude darin darf:

<Lesson />

- **Wo er liegt und wovon er ausgeht.** Der Worktree entsteht unter `.claude/worktrees/<name>/`
  auf einem neuen Branch `worktree-<name>`. Standardmäßig zweigt er vom Standard-Branch des Remotes
  ab, hat also weder deinen nicht gepushten Commit noch deine nicht committete Änderung. Mit
  `worktree.baseRef` auf `"head"` zweigt er von deinem lokalen `HEAD` ab und hat den Commit. Ein
  Repository ohne Remote zweigt immer von `HEAD` ab
  (siehe <DocLink page="worktrees" anchor="choose-the-base-branch">Basis-Branch wählen</DocLink>).
- **Nur verfolgte Dateien werden ausgecheckt.** `.env` und die Datenbank unter `data/` sind von git
  ignoriert, ein neuer Worktree hat also keine davon. Eine Datei `.worktreeinclude` im
  Projektverzeichnis kopiert ignorierte Dateien, die zu ihren Zeilen passen, in `.gitignore`-Syntax.
  Eine Zeile, die mit `**/` beginnt, reicht nicht in ein Verzeichnis, das als Ganzes ignoriert ist,
  außer der Name nach `**/` steht im Pfad des Verzeichnisses; nenne also das Verzeichnis
  (siehe <DocLink page="worktrees" anchor="copy-gitignored-files-into-worktrees">ignorierte Dateien
  kopieren</DocLink>).
- **Isolation.** Claude Code lehnt ein `Edit` oder `Write` auf einen Pfad im Haupt-Checkout ab,
  einen Befehl, der dort läuft, und einen git-Befehl, dessen Text git dorthin schickt (`git -C`,
  `--git-dir`, `GIT_DIR`, ein `cd` vor git). Ein Befehl ohne git, etwa `cp`, erreicht den
  Haupt-Checkout trotzdem; nur deine Berechtigungsregeln und die Sandbox halten ihn auf
  (siehe <DocLink page="worktrees" anchor="how-claude-code-enforces-isolation">wie Claude Code die
  Isolation durchsetzt</DocLink>).
- **Beenden.** Enthält der Worktree keine Arbeit, entfernt Claude Code ihn und seinen Branch, ohne
  zu fragen, außer du hast der Sitzung einen Namen gegeben. Mit Änderungen oder Commits fragt es, ob
  du ihn behalten willst. Ignorierte Dateien zählen nicht als Arbeit, eine `.env`, die du darin
  geändert hast, ist also mit dem Worktree weg. Ein Lauf mit `claude -p` wird nie aufgeräumt
  (siehe <DocLink page="worktrees" anchor="clean-up-worktrees">Worktrees aufräumen</DocLink>).

Das Starter-Repo hat kein Remote, seine Worktrees zweigen also von deinem `HEAD` ab, und seine
`.gitignore` nennt `.claude/worktrees/` noch nicht. Starte `claude` zuerst einmal im Ordner, falls
du ihm noch nicht vertraut hast; `--worktree` braucht das. Der Startbefehl schreibt eine
`.worktreeinclude` mit einer Zeile, `.env`:

<TerminalTask
	start="echo .env > .worktreeinclude && claude -w seatmap-fix --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude sagt, dass es in `.claude/worktrees/seatmap-fix` auf dem Branch `worktree-seatmap-fix` ist und dass `.env` da ist. Die Änderung passiert nicht: Claude bekommt einen Fehler, der den Worktree nennt, und sagt dir das. In deinem ersten Terminal zeigt `git worktree list` zwei Checkouts, und `git status` listet `.claude/worktrees/` als nicht verfolgt. Beende die Sitzung: Im Worktree hat sich nichts geändert, also entfernt Claude Code ihn und seinen Branch, ohne zu fragen."
	instead="Wenn Claude Code mit einem Fehler endet, bevor die Sitzung beginnt, starte `claude` einmal im Ordner und bestätige den Vertrauensdialog, dann versuch es noch einmal. Kommt zuerst eine Berechtigungsabfrage für die Änderung, stimm zu: die Isolationsprüfung lehnt sie trotzdem ab. Fragt Claude Code beim Beenden, hat sich im Worktree etwas geändert; wähle Entfernen, oder führe `git worktree remove .claude/worktrees/seatmap-fix` selbst aus."
/>

<TryThis>

- Die Tests brauchen die Datenbank. Ergänze in `.worktreeinclude` eine Zeile, die `data/sleeper.db`
  kopiert. Warum schafft `**/sleeper.db` das nicht?
- Ergänze `.env.example` in `.worktreeinclude`. Warum steht sie nicht als kopiert da?
- Tippe `git -C ../../.. commit -am wip`, dann `GIT_DIR=../../../.git git log`, dann
  `echo wip >> ../../../NOTES.md`. Welcher davon erreicht deinen Haupt-Checkout?
- Claude hat im Worktree nichts geändert. Was passiert beim Beenden, und was mit `.env`? Und wenn du
  der Sitzung einen Namen gegeben hast?

</TryThis>

Ein Worktree pro Aufgabe hält parallele Sitzungen aus den Dateien der anderen heraus. Kopiere die
ignorierten Dateien, die sie brauchen, mit `.worktreeinclude`, nimm `.claude/worktrees/` in die
`.gitignore` auf, und kopiere ignorierte Dateien, die du behalten willst, vor dem Beenden heraus.
