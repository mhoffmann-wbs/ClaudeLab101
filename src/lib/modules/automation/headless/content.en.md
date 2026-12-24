<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalCommand } from './examples.ts';
</script>

`claude -p "…"` runs one prompt without the interactive interface and prints the answer, so a
script, a cron job or a CI step can call Claude. Nobody sits at that terminal, so nobody can answer
a permission prompt, and a call that would ask is denied. You decide beforehand what may run.

Every night the `sleeper` job runs the tests and writes a one-line summary to
`logs/test-summary.txt`. Claude's three calls stay the same. Change the command line, and see what
runs and what the job prints:

<Lesson />

- **A `-p` run starts in Manual mode.** With no `--permission-mode` and no `defaultMode` in a
  settings file, `claude -p` starts in `default`, not in auto mode like a terminal session. A call
  that needs approval is denied unless an allow rule approves it; calls that need none, such as
  `git log`, still run
  (see <DocLink page="permission-modes" anchor="which-mode-a-non-interactive-run-starts-in">which
  mode a non-interactive run starts in</DocLink>).
- **`--allowedTools` adds allow rules for this run.** They use permission rule syntax, as several
  arguments or comma-separated: `"Bash(npm test)" "Edit(logs/**)"`. A file rule for writing is an
  `Edit` rule; `Write(logs/**)` is accepted but never matches
  (see <DocLink page="headless" anchor="auto-approve-tools">auto-approve tools</DocLink> and the
  section <DocLink page="permissions" anchor="read-and-edit">Read and Edit</DocLink>). A
  `--permission-mode` sets a baseline instead: `acceptEdits` writes files, `dontAsk` denies
  whatever would ask
  (see <DocLink page="permission-modes" anchor="allow-only-pre-approved-tools-with-dontask-mode">dontAsk</DocLink>).
- **A denial doesn't fail the run.** Claude works around it, and the run still exits with `0`.
  With `--output-format json` you get one object: the answer in `result`, `is_error`, and every
  denied call in `permission_denials`. Check those fields in the script instead of reading the text
  (see <DocLink page="headless" anchor="get-structured-output">structured output</DocLink>).
- **`-p` loads the repository's setup without asking.** It reads `CLAUDE.md`, runs the hooks and
  connects the `.mcp.json` servers, even in a folder you never trusted. `--bare` skips them, still
  applies the permission rules in the settings files, and needs `ANTHROPIC_API_KEY` instead of your
  subscription login
  (see <DocLink page="headless" anchor="start-faster-with-bare-mode">bare mode</DocLink>).

Run the job's command in your shell in the starter repo:

<TerminalTask
command={terminalCommand}
expect="After a while the run prints one JSON object. `result` says all tests pass but that Claude couldn’t write `logs/test-summary.txt`, and `permission_denials` lists a `Write` with that `file_path`. `is_error` is `false`, and `echo $?` prints `0`. Run it again with `'Edit(logs/**)'` after `'Bash(npm test)'`: `permission_denials` is empty and `cat logs/test-summary.txt` shows the summary."
instead="If the output says you aren’t logged in, run `claude` once interactively and log in. If Claude asks a question instead of working, check that `-p` comes before the prompt. Delete `logs/test-summary.txt` afterwards."
/>

<TryThis>

- Add `"Write(logs/**)"` to `--allowedTools`. Does the summary get written? Which rule works?
- Replace `--allowedTools "Bash(npm test)"` with `--permission-mode acceptEdits`. Which call runs
  now, and which doesn't? Then put `--permission-mode dontAsk` in front of the original
  `--allowedTools`. Does anything change for this job?
- Add `--bare`. What does the run skip, what still applies, and which login does it need?

</TryThis>

In a `-p` run nobody answers prompts, so list what the job may do with `--allowedTools` or a mode.
Read the JSON output for `permission_denials`, and add `--bare` when the job doesn't need the
repository's setup.
