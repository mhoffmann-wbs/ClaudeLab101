<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

Everything Claude knows about your session sits in its **context window**: the system prompt, your
`CLAUDE.md` files and rules, your prompts, every file Claude read, every command output and its own
replies. Each request sends all of it again. A session fills the window step by step, and most of it
is what tools return.

Here is a session in the `sleeper` repo
(the <DocLink page="context-window" anchor="what-the-timeline-shows">docs' own timeline</DocLink> has
a longer one). File sizes come from the starter repo; the other numbers are illustrative. First Claude
adds the couchette fares. Then you ask it to go through four months of booking logs. Move the slider
to play the session, set a window with `/autocompact`, or press `/compact` at any step.

<Lesson />

What the session shows:

- **About 5,000 tokens before you type.** System prompt, environment, skill descriptions, `CLAUDE.md`
  and the `testing.md` rule. The fares task itself adds less than 3,000.
- **The logs fill the window.** Opus 5.5 has a window of 1M tokens, but by default Claude Code uses
  `auto`, which compacts near 400K: at about 367K
  (see <DocLink page="model-config" anchor="compaction-near-400k-on-a-1m-model">compaction near 400K
  on a 1M model</DocLink>). After the fourth batch of logs the context is past that mark, so the
  automatic pass runs before Claude writes its answer.
- **Compaction keeps the start, not the conversation.** The conversation becomes one summary. The
  system prompt, `CLAUDE.md` and rules without `paths` reload from disk. The `fares.md` rule and every
  file Claude read are summarized away with the rest. They come back when Claude touches the files
  again (see <DocLink page="context-window" anchor="what-survives-compaction">what survives
  compaction</DocLink>).

You can act before the automatic pass. `/compact focus on the fare change` compacts now and tells the
summary what to keep. `/autocompact 500k` sets the window for your model, `/autocompact auto` returns
to the default (see <DocLink page="model-config" anchor="set-the-auto-compact-window">set the
auto-compact window</DocLink>). The docs also suggest `/clear` between unrelated tasks, and a
subagent for large reads, so the file contents stay in its window instead of yours
(see <DocLink page="context-window" anchor="when-your-context-fills-up">when your context fills
up</DocLink>).

To see your own numbers, run `/context`. It breaks the window down by category, and `/context all`
lists every memory file.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude reads `src/fares.ts` and explains the quote. Run `/context all`: under **Memory files** you see `CLAUDE.md`, `.claude/rules/testing.md` and `.claude/rules/fares.md`. Now run `/compact` and then `/context all` again. **Messages** has shrunk to the summary, and `fares.md` is gone: it loaded during the conversation and was summarized with it. `CLAUDE.md` and `testing.md` are still there."
	instead="If `fares.md` is still listed after `/compact`, Claude may have read a fares file again since then. Check the conversation. If it wasn't listed before `/compact` either, Claude didn't open `src/fares.ts` with the Read tool."
/>

<TryThis>

- Type `1m` into the `/autocompact` field. Does the session compact at all, and how full does it get?
- Type `200k`. How often does it compact now, and after which step the first time?
- Reset, then press `/compact` right after Claude's summary of the fare change, and play on. Does
  that save you the automatic pass later?

</TryThis>

The window is a budget that each step spends. Keep startup content small, compact or clear when you
change topic, and let a subagent do reads that would fill your window.
