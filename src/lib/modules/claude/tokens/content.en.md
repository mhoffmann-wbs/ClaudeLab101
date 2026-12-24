<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Claude reads and writes **tokens**: chunks of text, roughly four characters of English each. The
model remembers nothing between two requests, so every request Claude Code sends carries the whole
context again: the system prompt with the tool definitions, your `CLAUDE.md`, and the conversation so
far. And one prompt is several requests. Each time Claude calls a tool, the result goes back to the
model in a new request.

That would get expensive fast without **prompt caching**. The API compares the start of each request,
the prefix, with what it processed a moment ago. The part that matches is read from the cache at a
fraction of the input price, and only the new part is processed and written to the cache
(see <DocLink page="prompt-caching" anchor="how-the-cache-is-organized">how the cache is
organized</DocLink>).

Here are two prompts in the `sleeper` repo on Opus 5.6. File sizes come from the starter repo; the
other numbers are illustrative. Prices are API list prices. On a subscription the same tokens count
against your plan's limits instead. Pick your account and what you do between the two prompts:

<Lesson />

What the session shows:

- **Two prompts, eight requests.** The context ends at about 11K tokens, but the requests sent
  over 60K input tokens between them, because each one sends everything again. That's why a short
  question late in a long session still costs the whole conversation
  (see <DocLink page="costs" anchor="why-usage-climbs-in-a-long-session">why usage climbs in a long
  session</DocLink>).
- **The cache carries the repeats.** Each request reads the one before it from the cache. On Opus
  5.6 a cache read costs a twentieth of the input price; writing costs more than plain input
  (1.25× for a five-minute cache, 2× for a one-hour cache). Without the cache the same session costs
  about twice as much.
- **Output is the expensive kind.** Under 4% of the tokens are output, but they make up about a third
  of the cost: output costs five times as much as input. Thinking counts as output, and the effort
  level is how you turn it up or down.
- **The match is exact.** Claude Code puts what rarely changes first: the system prompt and tools,
  then the project context, then the conversation. New content goes at the end. A change near the
  start recomputes everything after it.

Some actions make the next request start the cache over
(see <DocLink page="prompt-caching" anchor="actions-that-invalidate-the-cache">actions that
invalidate the cache</DocLink>):

- **A break longer than the cache lifetime.** The cache expires after a time without requests: one
  hour on a Claude subscription within your plan's usage, five minutes with an API key. Every request
  that reads it starts the timer again
  (see <DocLink page="prompt-caching" anchor="cache-lifetime">cache lifetime</DocLink>).
- **Another model.** Each model has its own cache, so the first request after `/model` writes
  everything again. While the cache is warm, Claude Code asks you to confirm the switch.
- **An effort change, on older models.** Opus, Sonnet and Haiku 5.5 and later and Fable 5.1 and later
  keep the cache when you change `/effort` with a subscription or an API key. Older models start over.
- **Compaction.** `/compact` sends one more request that reads the conversation from the cache and
  writes a summary, which is output. After it, only the system prompt comes from the cache. It pays
  off when the context you drop is large and you no longer need it; `/clear` costs nothing.

Editing files, editing `CLAUDE.md` mid-session, switching the permission mode and invoking skills keep
the cache: they leave the prefix as it is or add to the end.

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminal.prompt}
	expect="Claude reads `src/fares.ts` and explains the quote. Run `/usage`. Under **Session**, `Usage by model` lists input, output, cache read and cache write tokens, and the `Prompt cache (main)` line shows the requests so far and the share of input tokens served from the cache. Ask a follow-up (`Which test covers it?`) and run `/usage` again: the share from the cache has gone up. Now run `/model`, pick Sonnet and press `s` to switch for this session only. Claude Code asks you to confirm, because the cache is warm. Confirm, ask one more question, and `/usage` counts a miss."
	instead="If there is no `Prompt cache (main)` line, your Claude Code is older than v2.1.251: run `claude update`. On Pro, Max and Ultra the `Estimated cost` line is not your bill; it prices the tokens at API list prices."
/>

<TryThis>

- Take the 15-minute break, first with a subscription, then with an API key. Which request starts the
  cache over, and how does its cost compare with the same request on a warm cache?
- Switch to `/model sonnet` between the prompts. Sonnet costs half as much per token. Does the second
  prompt get cheaper?
- Run `/effort high` between the prompts. Does the cache survive on Opus 5.6?
- Run `/compact` between the prompts. What does the compaction cost here, and when would it pay off?

</TryThis>

Every request pays for the whole context, so a smaller context is cheaper on every turn, and the
cache keeps the repeats cheap as long as the prefix stays put. Pick the model and effort at the start,
compact at a natural break, and `/clear` between unrelated tasks
(see <DocLink page="costs" anchor="reduce-token-usage">reduce token usage</DocLink>).
