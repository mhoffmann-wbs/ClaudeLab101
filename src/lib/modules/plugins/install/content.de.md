<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Ein Plugin bündelt Skills, Agenten, Hooks und MCP-Server zu einem Paket, das du in einem Schritt
installierst. Plugins kommen aus einem **Marketplace**, einem Katalog, der sie auflistet. Claude Code
muss einen Marketplace kennen, bevor du daraus installieren kannst, und jedes Plugin hat eine ID der
Form `<plugin>@<marketplace>`
(siehe <DocLink page="plugins/loading" anchor="find-where-a-plugin-came-from">woher ein Plugin
kommt</DocLink>).

Das `sleeper`-Team hält seine Plugins in einem Marketplace namens `nighttrain-tools`. Die
eingecheckte `.claude/settings.json` nennt diesen Marketplace unter `extraKnownMarketplaces` und
schaltet sein Plugin `cabin-tools` unter `enabledPlugins` ein. Ändere die Dateien und die Schalter
und sieh, was deine Sitzung lädt:

<Lesson />

- **Eingetragen ist nicht installiert.** Eine Einstellungsdatei sagt nur, welche Plugins an sein
  sollen. Claude Code lädt ein Plugin beim Start aus dem, was auf deinem Rechner installiert ist.
  Ein Plugin, das nur die Projektdatei einschaltet, wartet also darauf, dass du
  `claude plugin install cabin-tools@nighttrain-tools --scope project` ausführst
  (siehe <DocLink page="plugins/loading" anchor="enabled-in-project-settings-but-not-installed">eingeschaltet,
  aber nicht installiert</DocLink>). Jeder Installations-Scope schreibt seine eigene Datei: user
  `~/.claude/settings.json`, project `.claude/settings.json`, local `.claude/settings.local.json`
  (siehe <DocLink page="plugins/install" anchor="choose-an-install-scope">Installations-Scopes</DocLink>).
- **Welche Datei entscheidet.** Die Dateien werden pro Plugin-ID zusammengeführt: Die höchste Datei,
  die die ID nennt, entscheidet, in der Reihenfolge managed, `--settings`, local, project, user. Ein
  Plugin, das keine Datei nennt, bleibt aus
  (siehe <DocLink page="plugins/loading" anchor="find-where-a-plugin-is-enabled">wo ein Plugin
  eingeschaltet ist</DocLink>).
- **Vertrauen.** Ein Repo kann nichts auf deinem Rechner installieren, bevor du ihm vertraust. Bis du
  den Vertrauensdialog bestätigst, ignoriert Claude Code die `extraKnownMarketplaces` des Repos ohne
  Meldung, und ein Plugin, das das Projekt einschaltet, lädt nicht, auch nicht unter `claude -p`
  (siehe <DocLink page="plugins/loading" anchor="trust-check-and-component-limits-for-repository-plugins">Vertrauensprüfung</DocLink>
  und <DocLink page="settings-reference" anchor="extraknownmarketplaces">extraKnownMarketplaces</DocLink>).
- **Namen.** Alles, was ein Plugin mitbringt, steht unter seinem Namen. Sein Skill in
  `skills/seat-map/` läuft als `/cabin-tools:seat-map`, sein Agent heißt `cabin-tools:berth-checker`
  (siehe <DocLink page="plugins/components" anchor="skills">Skills in einem Plugin</DocLink>). Zwei
  Plugins können also beide einen Skill `review` haben, ohne sich in die Quere zu kommen.

Der Starter enthält eine Kopie des Marketplace in `plugins/`. Füg ihn von dort hinzu und installier
das Plugin nur für dieses Repo:

<TerminalTask
	start="claude plugin marketplace add ./plugins && claude plugin install cabin-tools@nighttrain-tools --scope local && claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Die Installation gibt `Installed plugin: cabin-tools@nighttrain-tools (scope: local)` aus und schreibt die ID in `.claude/settings.local.json`. In der Sitzung erscheint `/cabin-tools:seat-map`, sobald du `/cabin` tippst. Claude fragt, bevor es `node scripts/seatmap.ts 4` ausführt, zeigt dann den Sitzplan von Wagen 4 (sleeper, Abteile 01 bis 12) und sagt, dass der Wagen 12 Abteile mit 24 Plätzen hat."
	instead="Schlägt das Hinzufügen des Marketplace fehl, führ es im Wurzelordner des Starter-Repos aus. Erscheint der Skill nicht, öffne mit `/plugin` den Tab Errors. Zum Aufräumen danach: `claude plugin uninstall cabin-tools@nighttrain-tools --scope local` und `claude plugin marketplace remove nighttrain-tools`."
/>

<TryThis>

- Installier das Plugin und schalte es dann in deiner User-Datei mit
  `"cabin-tools@nighttrain-tools": false` aus. Warum lädt es trotzdem, und welche Datei schaltet es
  nur für dich aus?
- Nimm den Haken beim Vertrauensdialog weg. Was passiert mit dem Marketplace und mit der
  Installation?
- Starte mit `--plugin-dir ./cabin-tools`, deiner Arbeitskopie des Plugins. Welche Kopie lädt, und
  was behauptet `claude plugin list` weiterhin über die installierte?

</TryThis>

Das Repo nennt den Marketplace und die Plugins; installieren muss sie jede Person selbst, und die
höchste Datei, die ein Plugin nennt, entscheidet, ob es läuft. Willst du ein Plugin, das das Team
einschaltet, für dich abschalten, schreib `false` in deine lokale Datei.
