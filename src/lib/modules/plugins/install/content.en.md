<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

A plugin bundles skills, agents, hooks and MCP servers into one package you install in one step.
Plugins come from a **marketplace**, a catalog that lists them. Claude Code has to know a
marketplace before you can install from it, and every plugin has an id of the form
`<plugin>@<marketplace>`
(see <DocLink page="plugins/loading" anchor="find-where-a-plugin-came-from">where a plugin came
from</DocLink>).

The `sleeper` team keeps its plugins in a marketplace called `nighttrain-tools`. Its checked-in
`.claude/settings.json` names that marketplace under `extraKnownMarketplaces` and turns on its
`cabin-tools` plugin under `enabledPlugins`. Change the files and the switches, and see what your
session loads:

<Lesson />

- **Declared isn't installed.** A settings file only says which plugins should be on. Claude Code
  loads a plugin at startup from what is installed on your machine, so a plugin that only the
  project file turns on waits for you to run `claude plugin install cabin-tools@nighttrain-tools --scope project`
  (see <DocLink page="plugins/loading" anchor="enabled-in-project-settings-but-not-installed">enabled
  but not installed</DocLink>). Each install scope writes its own file: user
  `~/.claude/settings.json`, project `.claude/settings.json`, local `.claude/settings.local.json`
  (see <DocLink page="plugins/install" anchor="choose-an-install-scope">install scopes</DocLink>).
- **Which file decides.** The files merge per plugin id: the highest file that mentions the id
  decides, in the order managed, `--settings`, local, project, user. A plugin no file mentions
  stays off
  (see <DocLink page="plugins/loading" anchor="find-where-a-plugin-is-enabled">where a plugin is
  enabled</DocLink>).
- **Trust.** A repository can't install anything on your machine before you trust it. Until you
  accept the trust dialog, Claude Code ignores the repository's `extraKnownMarketplaces` without a
  message, and a plugin the project turns on doesn't load, even under `claude -p`
  (see <DocLink page="plugins/loading" anchor="trust-check-and-component-limits-for-repository-plugins">trust
  check</DocLink> and <DocLink page="settings-reference" anchor="extraknownmarketplaces">extraKnownMarketplaces</DocLink>).
- **Names.** Everything a plugin brings is namespaced under its name. Its skill in
  `skills/seat-map/` runs as `/cabin-tools:seat-map`, and its agent is `cabin-tools:berth-checker`
  (see <DocLink page="plugins/components" anchor="skills">skills in a plugin</DocLink>). Two
  plugins can each have a `review` skill without a clash.

The starter carries a copy of the marketplace in `plugins/`. Add it from there and install the
plugin for this repository only:

<TerminalTask
	start="claude plugin marketplace add ./plugins && claude plugin install cabin-tools@nighttrain-tools --scope local && claude --permission-mode default"
	prompt={terminalPrompt}
	expect="The install prints `Installed plugin: cabin-tools@nighttrain-tools (scope: local)` and writes the id to `.claude/settings.local.json`. In the session, `/cabin-tools:seat-map` appears when you type `/cabin`. Claude asks before it runs `node scripts/seatmap.ts 4`, then shows the seat map of car 4 (sleeper, cabins 01 to 12) and says the car has 12 cabins with 24 places."
	instead="If the marketplace add fails, run it from the root of the starter repo. If the skill doesn't appear, run `/plugin` and open the Errors tab. To clean up afterwards, run `claude plugin uninstall cabin-tools@nighttrain-tools --scope local` and `claude plugin marketplace remove nighttrain-tools`."
/>

<TryThis>

- Install the plugin, then turn it off in your user file with
  `"cabin-tools@nighttrain-tools": false`. Why does it still load, and which file turns it off for
  you alone?
- Untick the trust dialog. What happens to the marketplace and to the install?
- Start with `--plugin-dir ./cabin-tools`, your working copy of the plugin. Which copy loads, and
  what does `claude plugin list` still claim about the installed one?

</TryThis>

The repo names the marketplace and the plugins; each person installs them, and the highest file
that mentions a plugin decides whether it runs. To opt out of a plugin the team turns on, write
`false` in your local file.
