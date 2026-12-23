<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import Reach from './Reach.svelte';
	import { task } from './examples.ts';
</script>

A Bash rule matches the text of a command. A `Read` or `Edit` rule matches a file path, written as a
gitignore pattern: `*` stays within one folder, `**` crosses folders, and a pattern that matches a
folder also matches everything in it. What trips people up is where a pattern starts. The docs list
four forms (see <DocLink page="permissions" anchor="how-path-patterns-match">how path patterns
match</DocLink>):

- `//etc/hosts` starts at the filesystem root.
- `~/.ssh/**` starts at your home directory.
- `/src/**` starts at the settings file's own place: the project root for project and local
  settings, but `~/.claude` for your user settings. A single slash is **not** an absolute path.
- `src/**` or `.env`, with no prefix, starts at the directory you started Claude Code in.

The `sleeper` repo now has a second project inside it, the agency export in `tools/agency-export/`,
with its own `src/` folder and its own `.env`. Pick a rule below, or write your own, and see which
files it covers.

<Lesson />

Three things to take from it:

- A bare name like `.env` matches at any depth, so `Read(.env)` covers both `.env` files. To cover
  only the one at the top of the repo, anchor it: `Read(/.env)`.
- `src/**` reaches further in a deny or ask rule than in an allow rule. As an allow rule it covers
  only the top `src/`. As a deny rule it covers every folder named `src`, the agency export's
  included. To allow every `src`, write `**/src/**`
  (see <DocLink page="permissions" anchor="how-deep-a-pattern-matches">how deep a pattern matches</DocLink>).
- `Edit(/src/**)` in your user settings covers nothing in the repo. There `/` means `~/.claude`.
  To write a user rule that applies in every project, start it with `~/` or `//`.

Now say `Read(.env)` is a deny rule in the project settings. Here is what it reaches and what it
doesn't:

<Reach />

A Read deny rule covers Claude's file tools: Read, Grep and Glob, and Edit and Write on the same
path too. In a Bash command Claude Code can analyze, it also covers the files that `cat`, `head`,
`tail` and `sed` name. It doesn't cover a command that reads the file without naming it, such as
`grep -r` on the folder, or a program that opens files itself, like `node --env-file=.env`. The
docs say so in their warning
on <DocLink page="permissions" anchor="what-read-and-edit-rules-cover">what Read and Edit rules
cover</DocLink>. For a limit that holds for every program, use the sandbox.

Reads have one more limit: the working directories. Claude reads files in the directory you started
in without asking. A file outside it, such as `~/.ssh/id_ed25519`, asks you first, unless an allow
rule covers it or you add its folder with `--add-dir` or `permissions.additionalDirectories`
(see <DocLink page="permissions" anchor="working-directories">working directories</DocLink>).

<TerminalTask
	start="claude --permission-mode default --settings lab/paths.json"
	prompt={task.prompt}
	expect="Claude tries to read `tools/agency-export/.env`, and Claude Code refuses: `Read(.env)` matches at any depth. If Claude tries `cat` on the file next, that is refused too. Claude then answers from the README, or tells you it can't open the file."
	instead="If Claude reads the values with `grep -r` or a script, you've seen the gap from above: the deny rule only covers commands that name the file. Answer **No** if Claude Code asks you to approve such a command."
/>

<TryThis>

- Pick `Read(//etc/hosts)` and delete one of the two slashes. Why does nothing match now?
- Pick `Edit(src/**)` and switch between allow and deny. Which file comes and goes?
- Write `Read(*.env)`. Which files does it match? Does `.env.example`?

</TryThis>

Write a path rule as if you were writing `.gitignore`, then check where it starts. For secrets,
prefer a bare name such as `.env`, since it matches every copy. And remember that a deny rule stops
Claude's tools, not every program a command starts.
