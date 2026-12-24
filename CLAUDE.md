# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ClaudeLab101 is an interactive, bilingual (EN/DE) web app that teaches Claude Code (about 80%) and how Claude works
(the first two chapters). It is a sister app of `../SQLLab101`, `../StatLab101`, `../ETLLab101` and
`../PandasLab101` and copies their stack, conventions and module pattern. Claude Code can't run in a browser, so
"run it yourself" has two forms: **pure-TS simulators** of Claude Code's deterministic mechanics (`src/lib/sim/`),
and **terminal tasks** (`<TerminalTask>`) you do in a real Claude Code session in the Night Train starter repo.
Next to the modules come the Config Lab (`lib/lab/`: a setup, scenarios and presets run through the simulators), the
Session Explorer and the missions (`lib/missions/`). The app is deployed as a static site to GitHub Pages.

- `PLAN.md` holds the agreed decisions, the target architecture, the chapter list and the phased roadmap. **Check
  it for the current phase before starting work, and tick off items when they're done.** For any shared piece
  (shell, ui, scripts, missions, explorer, editor), the siblings are the reference: PandasLab101 is the newest.
  Copy it from there and adapt it; don't reinvent it.
- **The simulators follow the docs, not memory.** Claude Code changes fast and training data is out of date. Before
  writing or changing simulator behaviour, read the current docs page (`curl -sL https://code.claude.com/docs/en/<page>.md`,
  index at `https://code.claude.com/docs/llms.txt`), cite its anchor in a comment, and pin the docs' own
  tables and examples in a test (`sim/permissions/permissions.test.ts` is the pattern). Write down in the file
  header what a simulator leaves out (`decide.ts`). `sim/version.ts` → `CC_VERSION` is the Claude Code version the
  fixtures target.
- **Always link the official docs.** Every module lists its pages in `meta.ts` → `docs` (rendered as the
  documentation box) and links them inline with `<DocLink page="permissions" anchor="…">text</DocLink>`. Build URLs
  only through `src/lib/docs/claudeCode.ts`; add a page (with its EN and DE title as the docs show them) when a
  module needs it, then run `node scripts/check_doc_links.mjs`. German readers get `/docs/de/`; the German pages
  keep the English anchors.
- The storyline is **Night Train**: `sleeper`, booking code for a fictional European night-train line (cabins,
  routes, fares, seat maps). Keep every example, scenario and terminal task in it.

Content rules: the text addresses the reader as "you"/"du" and never names a target audience. Readers know a
terminal, git and an editor but are new to Claude Code. Every module ships with both `en` and `de` content. Code,
commands, settings keys and tool names stay English in both languages. Module text structure: short intuition →
interactive visual (simulator) → `<TerminalTask>` → `<TryThis>` → short takeaway. Ship a module with **one**
example first and put further ideas in the "Additional examples" backlog in PLAN.md. Every claim the text makes
(including the answers its TryThis tasks lead to) is pinned in `<slug>.test.ts` through the simulators
(`permissions/allow-deny` is the module to copy). There is no link to `../ClaudePrep` and no exam content.

## Commands

```bash
npm run dev                     # dev server
npm run check                   # svelte-check (types)
npm run lint                    # prettier --check + eslint; `npm run format` fixes formatting
npm test                        # vitest, all tests once
npx vitest run src/lib/sim/permissions/permissions.test.ts -t "wildcard"   # single file / single test
BASE_PATH=/ClaudeLab101 npm run build && BASE_PATH=/ClaudeLab101 npx vite preview --port 4180   # as on GitHub Pages
node scripts/check_doc_links.mjs   # every docs page (EN + DE) and anchor exists (network)
```

CI (`.github/workflows/deploy.yml`) runs check, lint, test and build; on `main` it deploys `build/` to Pages.

## SvelteKit 3 specifics (differ from older docs and training data)

- Kit config lives in `vite.config.ts` inside `sveltekit({...})`. There is no `svelte.config.js`.
- The lib alias is `#lib` (Node subpath import, set in package.json), **not** `$lib`. Imports of `.ts` files need the
  extension: `import { t } from '#lib/i18n/index.ts'`. `.svelte` imports already have one.
- Param matchers are defined in one file, `src/params.ts`, via `defineParams` from `@sveltejs/kit/params`.
- `base` is gone from `$app/paths`. Use the helpers in `src/lib/paths.ts` (`homeHref`, `chapterHref`, `moduleHref`,
  `labHref`, `explorerHref`, `missionsHref`, `switchLangHref`). They add the base path and the trailing slash
  (`trailingSlash = 'always'`). A new top-level route also needs a branch in `switchLangHref`. `asset()` only
  accepts files that exist in `static/` at sync time.
- Every page is prerendered. Code that touches browser APIs (`localStorage`, `navigator.clipboard`,
  `requestAnimationFrame`) must run in `$effect`/`onMount` or event handlers, never at component top level.
- mdsvex: a bare `<` or `>` in markdown prose breaks the compile; write `&lt;` / `&gt;`. Bare braces are Svelte
  expressions, so settings JSON and code go in `examples.ts` as `String.raw` and reach the content as props. A source
  line that **starts** with a component (`<DocLink …`, even indented in a list) ends the paragraph there, so put a
  word before it on the line (`registry.test.ts` checks unindented ones).
- Keep `package-lock.json` in step with the siblings' versions; a fresh lock pulls a newer Svelte that deprecates
  `class:` and `{@const}`, which the shared components use. Remove packages with `npm uninstall`, never by
  regenerating the lock.

## Architecture

- **Shell (from PandasLab101)**: routes `[lang=lang]/` → home, `[chapter]/`, `[chapter]/[module]/`, `lab/`,
  `explorer/`, `missions/`; the root `/` redirects by browser language. `modules/registry.ts` discovers modules via
  `import.meta.glob`, so adding a module never touches routes. Chapters (numbered from 0) are fixed in
  `chapters.ts`. Shared UI strings go in `src/lib/i18n/{en,de}.ts` (`de` is typed against `en`). `ui/ChapterArt.svelte`
  draws one short story per chapter (phases via `ArtPhases`, vocabulary in `art.css`; runs `c6`, asks `c2`,
  refused `.bad`).
- **Modules**: `src/lib/modules/<chapter>/<slug>/` with `meta.ts` (`order`, `title`, `summary`, `docs`,
  `related`), `content.{en,de}.md`, `examples.ts` (settings, scenarios with the outcome the text claims, the
  terminal task), `Lesson.svelte` (own state, local `{en,de}` strings, renders simulator output only) and
  `<slug>.test.ts` (`registry.test.ts` requires it).
- **`src/lib/sim/`** (pure TS, UI-free; the UI words outcomes from codes, `perm.reason.*` in i18n):
  `permissions/` = `rules.ts` (parse `Tool(specifier)`, tool-name globs), `bash.ts` (split compound commands,
  strip wrappers and variables, wildcard match, read-only set, acceptEdits commands), `paths.ts` (gitignore-style
  Read/Edit patterns with their four anchors, protected paths, `!` carve-outs, working directories), `decide.ts`
  (deny → ask → critical paths / AskUserQuestion / block-outside → protected paths → bypass → allow / read-only /
  acceptEdits / plan → mode fallback). Also `settings/` (`resolve.ts`; `sessionEnv()` gives `decide` the working
  directories), `memory/`, `hooks/`, `context/`, `session/` (`runSession`, checkpoints, resume), `agents/` (definitions and scopes, tool pool, mode, model, startup context), `commands/` (catalog, the `/`
  menu's matching, what Enter runs), `skills/`, `styles/` (output styles), `models/` (aliases, which
  source picks the model, windows, effort), `mcp/` (server scopes, approvals, `${VAR}`), `plugins/` (`enabledPlugins`
  per id, installs, trust, `--plugin-dir`, namespaced names), `actions/` (the GitHub Action: whether a comment starts a run, its checks, the workflow file), `headless/` (`claude -p` command lines: flags, the starting mode, would-ask calls denied, startup with `--bare`, stdout), `team/` (which files a commit takes to teammates: the docs' Commit column,
  `.gitignore` and the global excludes line, what each does in a clone) and `vfs.ts`.
- **`<TerminalTask>`** (`ui/TerminalTask.svelte`): how to start Claude Code in the starter repo (`start`, e.g.
  `claude --settings lab/<module>.json`), the prompt or command, what you should see and what to do if not.
  `lib/starter/index.ts` → `STARTER_ZIP` turns the download link on once Phase 1 builds the zip.
- **Config Lab** (`lib/lab/`): `setup.ts` (reference setup), `run.ts` (`runScenario` → `ScenarioRecord`, pure),
  `scenarios.ts`, `presets.ts` (each pinned in `lab.test.ts`), `why.ts` (reason code → step), `FileEditor.svelte`
  (CodeMirror from `lib/editor/`, loaded on mount), `WhyPanel.svelte`. A module opens it with `lab` in `meta.ts`
  (`labHref(lang, preset)` → `?preset=`, read on mount since the page is prerendered).
- **Missions** (`lib/missions/`, one file per chapter): a story, a start setup, goals as `Check`s over the
  simulators (`check.ts`: a call's decision through `runScenario`, optionally its reason or the rule's level;
  instructions in context through `loadMemory`; the model and effort through sim/models; the starting mode; one
  file's value; a skill through sim/skills; a subagent through sim/agents; an `@` through sim/mentions; a `.mcp.json` server through sim/mcp; a plugin or marketplace on a
  machine through sim/plugins; a script's `claude -p` line through sim/headless; `Setup.files` holds the skill,
  agent, `.mcp.json` and script files), checked live as you edit in the lab's `FileEditor`, hints and the solution as whole files. `missions.test.ts` plays each one (the start misses a goal, the solution reaches all)
  and pins its hints and success text. Pages: `missions/`, `missions/[id]/` (`missionHref`); chapter pages list
  their missions; `progress.svelte.ts` stores completed missions in localStorage.
- **Theme**: CSS tokens in `src/app.css` (light/dark). Never use raw hex in components. Decisions are coloured
  `--good` (runs), `--series-2` (asks), `--critical` (refused).

## Verifying UI changes

Build with `BASE_PATH=/ClaudeLab101`, run `vite preview --port 4180` (4173 is often taken by a sibling's preview;
an audit against the wrong server shows Chrome's error page as `#main-message` findings), then use the
headless-Chrome helpers. **Restart `vite preview` after every rebuild**: it indexes `build/` at startup. A preview
started as a background task can be stopped between calls; start it in the same command as the audit.

- `node scripts/screenshot.mjs <url> <out.png> "<js>" [waitMs]`: runs JS in the page (inside an async function; it
  must `return` a value), saves a screenshot and prints the return value and console messages. Env: `W`/`H` window
  size, `HOVER=x,y`, `CDP_PORT` when running several at once.
- `find build/en build/de -name index.html | sed -e 's#build##' -e 's#index.html##' | xargs node scripts/a11y-audit.mjs http://localhost:4180/ClaudeLab101 dark`:
  axe-core audit of all pages. Run it for `light` and `dark` and keep it at zero violations (`{}`).

Check both languages, both themes and a narrow width (`W=500`).

## Subagents

Prefer cheaper models for delegated work: Sonnet for a module that follows an existing one and for EN/DE content;
Haiku for boilerplate and consistency checks (i18n keys, doc links). Keep the simulators' design and any judgement
of what Claude Code actually does (reading the docs, recording fixtures) in the main session.

## Git

Commit after each finished step (a phase item or a module), once `check`, `lint` and `test` pass.
