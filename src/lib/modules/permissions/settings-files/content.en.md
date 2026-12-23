<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

The rules from the last modules always sat in one file. In practice a session reads several: your
own `~/.claude/settings.json`, the project's committed `.claude/settings.json`, your personal
`.claude/settings.local.json` next to it, whatever you pass with `--settings`, and on a managed
machine your organization's settings. Each file has a scope, the people and projects it reaches
(see <DocLink page="settings" anchor="settings-files-and-who-they-affect">settings files and who
they affect</DocLink>).

When two files set the same key, two rules decide. A single value, such as `model` or
`spinnerTipsEnabled`, comes from the highest level that sets it: managed, then command line, then
project local, then shared project, then user
(the <DocLink page="settings" anchor="settings-precedence">precedence stack</DocLink>). A list,
such as `permissions.allow`, isn't overridden at all. Claude Code merges the lists of all files, and
then deny → ask → allow decides as before, whichever file a rule came from.

Here are the three files of a session in the `sleeper` repo. Your user file allows `git push`. The
team's project file denies it and asks before migrations. Your local file allows the migrations and
tries to start in `bypassPermissions`. Edit any file, add one for another level, or untick the trust
box.

<Lesson />

What the stack shows:

- **`spinnerTipsEnabled` comes from your local file.** User sets `false`, the project overrides it
  with `true`, and your local file overrides that with `false` again. That is what the local file is
  for: personal exceptions in one project, without a commit.
- **`git push` is refused, although your user file allows it.** All three allow rules are in effect,
  but deny rules are checked first, so a deny from any level beats an allow from any other
  (see <DocLink page="permissions" anchor="settings-precedence">how rules combine</DocLink>). A
  higher level doesn't help an allow rule either.
- **`npm run db:migrate` still asks.** Your local allow rule is there, but the project's ask rule
  comes first. "Yes, and don't ask again" on a prompt saves exactly such a local allow rule, so this
  is why a command can keep asking after you said that.
- **The session starts in `default`.** Project and local files can't start you in
  `bypassPermissions` or `auto`; only your user file, managed settings or `--permission-mode` can
  (see <DocLink page="settings" anchor="a-value-you-set-is-ignored">a value you set is
  ignored</DocLink>).
- **Untick the trust box** and `npm test` asks: allow rules from the committed project file wait
  until you trust the folder. Its deny and ask rules apply right away, and your local file counts as
  your own.

To see which files a real session loaded, run `/status`: its `Setting sources` line lists them, and
`--settings` shows as `Command line arguments`. `/permissions` lists every rule in effect.

For the terminal task, create `.claude/settings.local.json` in the `sleeper` folder by hand, with
this content:

<pre><code>{task.local}</code></pre>

Then start Claude Code with `lab/settings-files.json`, which denies the same command:

<pre><code>{task.cli}</code></pre>

<TerminalTask
	start="claude --permission-mode default --settings lab/settings-files.json"
	prompt={task.prompt}
	expect="Claude Code refuses `npm test`: the deny rule from the command line beats the allow rule in your local file. Run `/status`: `Setting sources` lists `Project local settings` and `Command line arguments`. `/permissions` shows both rules. When you are done, delete `.claude/settings.local.json`, because later tasks expect it gone."
	instead="If the tests run, Claude Code didn't load the lab file: check that you started it in the `sleeper` folder with `--settings`. If Claude then tries `node --test` directly, Claude Code asks you, because no rule covers that command. Answer **No**."
/>

<TryThis>

- Move `"defaultMode": "bypassPermissions"` from the local file into the user file's `permissions`.
  Which mode does the session start in now, and which calls still don't run on their own?
- Put `{ "allowManagedPermissionRulesOnly": true }` in the managed file. What happens to
  `Read(.env)`, and why?
- Add a trailing comma after the last allow rule in the local file. Which `spinnerTipsEnabled`
  applies now?

</TryThis>

Put a setting where its scope fits: team rules in the committed project file, your own exceptions in
the local file, preferences for every project in your user file. Single values go to the highest
file that sets them, rules add up, and a deny from any file holds.
