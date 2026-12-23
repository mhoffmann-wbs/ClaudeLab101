<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { task } from './examples.ts';
</script>

A `CLAUDE.md` grows with the project. Two tools keep it in shape, and they do different things.

An **import** pulls another file in. Write `@README.md` anywhere in a `CLAUDE.md`, and Claude Code
loads that file right after the one that names it. The path is relative to the importing file, `~/`
starts in your home directory, imported files can import further files up to four hops deep, and an
`@` inside backticks is just text (see <DocLink page="memory" anchor="import-additional-files">import
additional files</DocLink>). Imports help you organize, but they don't save context: the imported
file loads whenever its importer does.

A **rule** is a Markdown file in `.claude/rules/`, one topic per file. Without frontmatter it loads
at launch, like `CLAUDE.md`. With a `paths` list in its frontmatter it waits until Claude reads,
writes or edits a matching file (see <DocLink page="memory" anchor="path-specific-rules">path-specific
rules</DocLink>). That is what saves context: the fare rules only cost tokens in a session that
touches fares. The patterns are relative to the folder that holds `.claude/`, here the repo root.

The `sleeper` repo has two rules: `testing.md` without `paths`, and `fares.md` for `src/fares.ts`,
`src/legacy/**` and `test/fares.test.ts`. In this lesson its `CLAUDE.md` also imports the README,
and your `CLAUDE.local.md` imports a notes file from your home directory. Edit any of the files,
then let Claude work.

<Lesson />

What the timeline shows:

- **The README loads right after `CLAUDE.md`**, at launch, because `CLAUDE.md` imports it.
- **Your notes file doesn't load.** An import in a project file that points outside the project
  waits for your approval. The first time you start Claude Code in such a project, a dialog lists
  those files. If you decline, it doesn't ask again. This protects you from files that someone else
  committed. Imports in your own `~/.claude/CLAUDE.md` load without asking.
- **`testing.md` loads at launch, `fares.md` waits.** Reading `src/routes.ts` loads nothing.
  Reading `src/fares.ts`, the legacy tariff or editing the fare tests loads it, once. The
  frontmatter itself never reaches Claude.

Rules can also be personal: files in `~/.claude/rules/` apply in every project and load before the
project's rules (see <DocLink page="memory" anchor="user-level-rules">user-level rules</DocLink>).
Neither set overrides the other, so keep them consistent.

The starter repo's `CLAUDE.md` imports nothing, so your session starts without the approval dialog.
Start Claude Code in the `sleeper` folder and run `/context all`: under **Memory files** you see
`CLAUDE.md` and `.claude/rules/testing.md`, but not `fares.md`. Then send the prompt.

<TerminalTask
	start="claude --permission-mode default"
	prompt={task.prompt}
	expect="Claude reads `src/fares.ts` and answers 21 cents. Run `/context all` again: **Memory files** now lists `.claude/rules/fares.md` too. Reading a file that matches its `paths` loaded it."
	instead="If `fares.md` is missing, check that Claude opened `src/fares.ts` with the Read tool and didn't just search it with `grep`. If `testing.md` is missing too, you didn't start in the `sleeper` folder."
/>

<TryThis>

- In `fares.md`, change `'src/legacy/**'` to `'legacy/**'`. Which call still loads the rule, and
  why not the tariff?
- Put `@README.md` in `CLAUDE.md` between backticks. What happens to the README?
- Delete the frontmatter of `fares.md`, the lines from `---` to `---`. When does it load now?

</TryThis>

Use imports to keep one `CLAUDE.md` readable, and rules with `paths` for instructions that only
matter in part of the code. Only the second saves context.
