<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

You start Claude Code by typing `claude` in the folder you want to work on. That folder becomes the
session's **working directory**: Claude can read anything in it, and it asks before it reaches
beyond it. The first time you start Claude Code in a folder, it asks whether you trust the folder.
Then the prompt appears, with the version, the model and the working directory above it
(see <DocLink page="quickstart" anchor="step-2-start-your-first-session">starting your first session</DocLink>).

You type a task and Claude works on it in a loop: it gathers context, takes action and checks the
result (see <DocLink page="how-claude-code-works" anchor="the-agentic-loop">the agentic loop</DocLink>).
Each step is a **tool call**: a tool such as `Read`, `Edit` or `Bash`, and its input, such as the
file to read or the command to run. Below, each call is written the way a permission rule names it,
`Read(src/cabins.ts)` or `Bash(npm test)`; you'll write rules in that form in chapter 3. In the
session, press `Ctrl+O` to open the transcript viewer, which shows the tool calls in detail.

Which calls run on their own and which ask you depends on the **permission mode**. Since v2.1.283
an interactive session starts in `auto` mode, where a classifier model checks most calls for you.
The terminal tasks in this app start with `--permission-mode default` instead, so Claude Code asks
you in the same places as in the text. The status bar calls that mode Manual.

Here is a first session in the `sleeper` repo, with no settings of its own. Pick a prompt to see
the calls Claude makes for it:

<Lesson />

The two prompts follow the table in
the <DocLink page="permissions" anchor="permission-system">permission system</DocLink> docs:

- **Reads run.** `Read` runs without asking for files inside the working directory. The first
  prompt only reads, so nothing in it asks you.
- **Commands ask, except read-only ones.** `ls`, `cat`, `grep`, `find`, `git log` and `git diff`
  are on the built-in list
  of <DocLink page="permissions" anchor="read-only-commands">read-only commands</DocLink> and run.
  `npm test` isn't on it, so it asks.
- **Edits ask.** A new or changed file in the repo waits for your answer.
- **Web requests ask.** `WebFetch` asks, except for a few preapproved documentation sites.

On macOS and Linux, Claude searches with `find` and `grep` through the Bash tool. That's why the
searches above are `Bash(find …)` and `Bash(grep …)` calls; there is no separate search tool
(see <DocLink page="tools-reference" anchor="glob-tool-behavior">Glob tool behavior</DocLink>).

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="If you haven't used Claude Code in this folder yet, it first asks whether you trust it. Then the status bar shows `⏸ manual mode on`. Claude reads files such as `README.md` and `package.json` without asking, and sums up the project. When it wants to run `npm test`, Claude Code stops and asks: **Bash command**, the command, and **Do you want to proceed?** Choose **Yes**. The tests pass, except `upgrade.test.ts`, which fails now and then on purpose."
	instead="If `npm test` runs without a prompt, check the status bar: without `--permission-mode default` the session starts in auto mode, where the classifier approves the call. If the status bar does show `manual mode on`, an allow rule in your own `~/.claude/settings.json` covers `npm test`. Type `/permissions` to see which one."
/>

<TryThis>

- Type `Read(.env)` as your own call. It runs. Why, and what would stop it?
- Compare `find src -name "*.ts"` with `find src -name *.ts`. Why does the second one ask?
- Try `Read(~/.ssh/config)` and `cat ../notes.md`. What do the two have in common?
- `git log` runs, but `git commit -m "Count places"` asks. What's the difference?

</TryThis>

In Manual mode with no rules, Claude can look around the repo freely, but every change and every
command that isn't read-only waits for you. Read each call before you answer it: the tool and its
input tell you exactly what will happen. The next module covers your answers to those prompts.
