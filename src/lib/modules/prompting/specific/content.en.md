<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminal } from './examples.ts';
</script>

Claude starts every task by reading your code, and it's good at it: it finds the files, the
conventions and the test setup on its own. What it can't find is what was never in the repo: a
price someone decided on, which of two approaches you prefer, what "done" means to you. A specific
prompt hands over exactly that
(see <DocLink page="best-practices" anchor="write-a-specific-prompt">write a specific
prompt</DocLink>). The docs boil it down to three things: **what** you want, **where** to look, and
**how Claude will know it worked**.

Here is the couchette prompt from the tool loop, taken apart. Switch its parts on and off and watch
one way the session goes in `sleeper`, started with `lab/specific.json` in acceptEdits mode:

<Lesson panel="prompt" />

What each part changes:

- **What: the rate.** Nothing in the repo says what a couchette should cost. Without the rate,
  Claude finds the fares, sees seats at 9 and sleepers at 21 cents, and asks you. Another round
  trip, and you could have answered it up front. (A model may also pick a rate and tell you; either
  way it's a guess.) That's the docs' test for what to write down: could Claude find it by reading
  the code? (see <DocLink page="best-practices" anchor="tell-claude-what-it-cant-see">tell Claude
  what it can't see</DocLink>)
- **Where: the file.** Without it, Claude searches for `couchette` first and finds three files.
  With the path it goes straight to `src/fares.ts`. With `@src/fares.ts` it doesn't read it at all:
  Claude Code puts the file into your message before Claude sees it. Same tokens, one request
  fewer. On a task this small the search costs little. In a big repo, or with a name that shows up
  everywhere, naming the file saves more.
- **Check: run the tests.** Without it, Claude edits the fares and reports success. The tests now
  fail (an old test still expects couchettes to have no fare), and nobody has seen it yet. With the
  check, Claude sees the failure itself, fixes the test and runs them again until they pass
  (see <DocLink page="best-practices" anchor="give-claude-a-check-to-run">give Claude a check to
  run</DocLink>).

Unlike the other two parts, an `@` isn't something Claude reads and decides about. Claude Code does
it itself, the same way every time
(see <DocLink page="common-workflows" anchor="reference-files-and-directories">reference files and
directories</DocLink>). Point one at a few targets in `sleeper`:

<Lesson panel="mention" />

What the `@` does:

- **A file** comes with your message, if it fits the Read tool's limit (25,000 tokens by default; a
  text file over 256 KB doesn't). Type `@` and Claude Code suggests paths; Tab completes them.
- **A folder** gives a listing of what's in it, not the files' contents.
- **A file in a folder with its own `CLAUDE.md`** brings that file along: `@migrations/001_routes.sql`
  adds `migrations/CLAUDE.md`. Path-scoped rules don't load with an `@`. They wait for Claude's
  first Read or Edit of a matching file.
- **No tool call** means no PreToolUse hooks run. A Read deny rule still keeps a file out: with
  `Read(./.env)` denied, `@.env` gives Claude only the path.
- **`CLAUDE_CODE_DISABLE_FILE_MENTIONS=1`** turns the expansion off: Claude gets the paths and reads
  them with its own tools (and your hooks run). It counts from your shell, user settings, `--settings`
  or managed settings, but not from a project's settings.

<TerminalTask
	start="claude --permission-mode acceptEdits --settings lab/specific.json"
	prompt={terminal.vague}
	expect="Claude looks for where fares live (a search for couchettes, then `src/fares.ts`) and then asks what a couchette should cost, or picks a rate itself and says so. Press Esc if it starts editing, then run `/clear` and `git restore .`. Now send `Add couchette fares to @src/fares.ts at 14 cents per km, then run the tests.` This time Claude doesn't search: it edits the fares, runs `npm test`, sees `couchettes have no fare yet` fail, fixes that test and runs the tests again until they pass."
	instead="If Claude reads `src/fares.ts` again after your `@`, that's its choice, not a failed mention; the file was already in your message. If the first test run passes, Claude fixed the old test before running anything. If Claude runs `node --test …` instead of `npm test`, Claude Code asks first, because only `Bash(npm test)` is allowed. If `a sleeper cabin is free on NT401` fails, that's the starter's flaky test (about one run in ten); Claude may notice and run the tests again."
/>

<TryThis>

- Start with every part on, then switch off one at a time. Which one makes Claude stop before it
  changes anything, and which one leaves the tests broken without Claude noticing?
- Compare the path with the `@`. How many requests does each take, and when does the fares rule
  (`.claude/rules/fares.md`) load in each?
- Point the `@` at `.env`, then at `src/fares.ts` with the variable set in the project's settings.
  What does Claude get each time, and why?

</TryThis>

Tell Claude what it can't read from the repo, point it at the file (an `@` hands it over), and give
it a check that comes back pass or fail. The rest it can find out on its own.
