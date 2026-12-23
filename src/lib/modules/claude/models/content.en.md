<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Claude Code is a program on your machine; the thinking happens in a Claude model on Anthropic's
servers. There are four families: **Opus** for most coding work, **Sonnet** for lighter jobs,
**Haiku** for simple, fast ones, and **Fable** for the hardest and longest. You rarely type a full
model name. An alias like `opus` always points at the current version, and with nothing set your
account picks one for you
(see <DocLink page="model-config" anchor="model-aliases">model aliases</DocLink>).

Start a session in the `sleeper` repo your way, and see what you get:

<Lesson />

- **Who picks the model.** `/model` during the session beats `claude --model`, which beats the
  `ANTHROPIC_MODEL` variable, which beats `"model"` in a settings file. With none of them, your
  account's default applies: Opus 5.6 on most plans
  (see <DocLink page="model-config" anchor="setting-your-model">setting your model</DocLink>).
  `/model` also saves the choice as your default for new sessions.
- **The window.** Current models read up to 1M tokens. Claude Code still compacts a session near
  400K by default, because every later request is smaller after that. Opus 4.6 and Sonnet 4.6 have
  200K unless you ask for their `[1m]` variant
  (see <DocLink page="model-config" anchor="extended-context">extended context</DocLink>).
- **Effort.** How much the model reasons before it answers. The current models default to `medium`.
  Raise it to `high` when edge cases are likely, such as a bug in existing code, and lower it to
  `low` for a rename. A level the model doesn't have runs as the next one down
  (see <DocLink page="model-config" anchor="choose-an-effort-level">choose an effort level</DocLink>).
  On the current models thinking itself can't be switched off; effort is how you turn it down.
- **`opusplan`.** Plans on Opus in plan mode and switches to Sonnet to carry the plan out.

<TerminalTask
	start="claude --model sonnet --permission-mode default"
	prompt={terminal.line}
	expect="`/status` names the model: Sonnet 5.6, which the `sonnet` alias points at, and the session header says which effort level it runs at (medium). Run `/model` to see the picker with the other models, and close it with Esc."
	instead="If `/status` shows Sonnet 5.5, your Claude Code is older than v2.1.354, which brought the 5.6 models: run `claude update`. If it shows another model altogether, your organization may set a default or restrict models; `/status` also shows your account."
/>

<TryThis>

- Put `haiku` in the settings file and start with `--model sonnet`. Which model runs, and why?
- Start with `--model claude-opus-4-6` and `--effort xhigh`. Which effort level runs, and where
  does the session compact?
- Start with `--model opusplan`. Which model writes the plan, and which one edits the files?
- On an Enterprise account with nothing set, which model do you get?

</TryThis>

Start on the default and change it when the work tells you to: a smaller model or lower effort for
routine steps, more effort for tricky bugs, and Fable for work that outlasts a sitting.
`/status` tells you what's running.
