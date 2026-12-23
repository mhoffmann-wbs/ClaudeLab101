<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Manche Arbeit erzeugt weit mehr Ausgabe, als du je wieder liest: eine Suche durch Logs, ein langer
Testlauf, ein Stapel Dokumentation. In deiner Unterhaltung erledigt, bleibt all das im
Kontextfenster. Ein **Subagent** erledigt diese Arbeit in einem eigenen Kontextfenster und schickt nur
seinen Bericht zurück
(siehe <DocLink page="sub-agents" anchor="isolate-high-volume-operations">umfangreiche Operationen
auslagern</DocLink>).

Das `sleeper`-Repo hat einen Monat Buchungslogs in `logs/`, und Gruppenbuchungen auf NT401 sind im
März eingebrochen. Allein die Suche nach `NT401` liefert etwa 146.000 Tokens. Wähl, wer sie
erledigt und was die Aufgabe zurückverlangt:

<Lesson />

- **Claude selbst:** Die ganze grep-Ausgabe liegt in deiner Unterhaltung. Sie wird einmal bezahlt und
  dann mitgeschleppt, und sie bringt die nächste Komprimierung näher.
- **Ein Subagent mit Zusammenfassung:** Deine Unterhaltung bekommt die Aufgabe, die Claude
  geschrieben hat, und einen Bericht von ein paar hundert Tokens. Die 146.000 Tokens füllen stattdessen
  das Fenster des Subagenten, und sie sind weg, wenn er fertig ist.
- **Ein Subagent mit jeder fehlgeschlagenen Zeile:** 430 Zeilen kommen zurück, etwa das 50-Fache der
  Zusammenfassung. Ein Subagent spart nur so viel Kontext, wie sein Bericht weglässt.

Ein Subagent startet frisch
(siehe <DocLink page="sub-agents" anchor="what-loads-at-startup">was beim Start lädt</DocLink>). Er
sieht deine Unterhaltung nicht, auch nicht die Dateien, die Claude gelesen hat, oder die Skills, die
du benutzt hast. Er bekommt seinen eigenen System-Prompt und die Aufgabe, die Claude für ihn schreibt.
`general-purpose` lädt außerdem deine `CLAUDE.md`-Dateien und einen Schnappschuss von git status; die
eingebauten `Explore` und `Plan` lassen beides weg, um schnell zu bleiben. Das schadet selten, denn
Claude hat deine `CLAUDE.md` noch, wenn es den Bericht liest. Eine Regel, die beim Subagenten
ankommen muss, gehört in deinen Prompt, damit Claude sie in die Aufgabe schreibt.

`Explore` sucht und liest, hat aber kein `Edit` und kein `Write`
(siehe <DocLink page="sub-agents" anchor="built-in-subagents">eingebaute Subagenten</DocLink>). Ein
Subagent, den Claude aus deiner Unterhaltung startet, läuft im Hintergrund, du kannst also
weitertippen; sein Bericht kommt in einem späteren Zug, und braucht er eine Freigabe, erscheint die
Rückfrage in deiner Sitzung
(siehe <DocLink page="sub-agents" anchor="run-subagents-in-foreground-or-background">Vordergrund oder
Hintergrund</DocLink>). Seine eigenen Anfragen zählen trotzdem zu deiner Nutzung.

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude startet einen Subagenten, meist `Explore`; das Transkript zeigt die Aufgabe, die Claude für ihn geschrieben hat, und unter der Eingabe erscheint eine Zeile für ihn, solange er läuft. Wenn er fertig ist, meldet Claude, dass ab dem 3. März jede Gruppenanfrage der Agenturen für NT401 in den Liegewagen geht und mit `No fare for couchette yet` scheitert. Tipp dann `/context`: Deine Unterhaltung enthält den Bericht, nicht die Logzeilen."
	instead="Führt Claude `grep` selbst aus, sag, welchen Subagenten es nehmen soll: „Use the Explore subagent to …“. Ist gar kein Subagent verfügbar, ist vielleicht `CLAUDE_CODE_DISABLE_EXPLORE_PLAN_AGENTS` in deiner Umgebung gesetzt, oder eine Deny-Regel nennt `Agent`."
/>

<TryThis>

- Stell die Aufgabe auf **jede fehlgeschlagene Zeile** um. Wie viele Tokens mehr kommen in deiner
  Unterhaltung an?
- Vergleich `Explore` und `general-purpose`. Welcher startet mit `CLAUDE.md`, und warum fehlt sie
  `Explore` hier nicht?
- Wähl **Claude selbst**. Wo landet die grep-Ausgabe, und was heißt das für den Rest der Sitzung?

</TryThis>

Gib einem Subagenten Arbeit, deren Ausgabe du nicht mehr brauchst, und verlang die Antwort, nicht den
Beweisstapel. Muss der Subagent eine Regel kennen, schreib sie in deinen Prompt.
