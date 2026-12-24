# ClaudeLab101 – Implementation Plan

An interactive, bilingual (EN/DE) web app that teaches Claude Code, plus how Claude works. You see what Claude
Code decides and why (which rule allows a command, which CLAUDE.md loads, which hook fires), and then try it in a
real session in the Night Train starter repo. Sister app of `../SQLLab101`, `../StatLab101`, `../ETLLab101` and
`../PandasLab101` (same stack and conventions).

## Decisions (from the Q&A)

| Topic       | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack       | Same as PandasLab101: SvelteKit 3 + adapter-static, mdsvex, `#lib` alias, `src/params.ts`, `paths.ts`, prerendered, GitHub Pages base `/ClaudeLab101`. Shell copied from **PandasLab101** (newest), minus `python/`, `sql/`, `frame/`, `data/`                                                                                                                                                                                                                                                                                                                                    |
| Scope       | ~80% Claude Code; short foundation chapters on Claude (models, tokens, context, tool use, prompting)                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Readers     | Developers (terminal, git, editor) who are new to Claude Code. Text uses "you"/"du" and never names an audience                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Run it      | (1) TS simulators in `src/lib/sim/`; (2) terminal `<TryThis>` tasks against the starter repo, each with the expected outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Centrepiece | **Config Lab** (build a `.claude/` setup, fire scenarios at it, see which rule, hook or memory file decides and why), **Session Explorer** (step through a simulated agentic session, change the config, replay), **Missions** (result-checked by the simulators)                                                                                                                                                                                                                                                                                                                 |
| Story       | **Night Train**: `sleeper`, booking code for a fictional European night-train line (cabins, routes, seat maps, a DB migration, a legacy module to refactor). Keep all examples in this storyline                                                                                                                                                                                                                                                                                                                                                                                  |
| Starter     | A real repo in `starter/sleeper/`, zipped into `static/` at build time and downloaded from the app. TypeScript with no dependencies (Node ≥22 runs `.ts` natively, tests with `node --test`), so it needs no `npm install`                                                                                                                                                                                                                                                                                                                                                        |
| Truth       | Every module links the official Claude Code docs (`DocLink` / `meta.docs`, URLs only via `lib/docs/claudeCode.ts`, `scripts/check_doc_links.mjs`). Simulator rules cite a docs page and target a **pinned Claude Code version** (currently installed: 2.1.339). `scripts/record.mjs` records real `claude -p --output-format stream-json` runs in a temp copy of the starter repo into fixtures. Tests check the simulators against those fixtures to catch drift. Fixtures are real data: never edit them by hand. Recording needs auth and costs tokens, so it is not run in CI |
| ClaudePrep  | No links to it and no exam questions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

## Chapters (numbered from 0)

0. **How Claude works**: models and when to use which, tokens, the context window, the tool-use loop
1. **Prompting for code**: be specific, give context, point at files, iterate, ask for a plan first
2. **First session**: install, `claude`, reading tool calls, approve/reject, Esc to interrupt, `--continue`/`--resume`, `/clear`, checkpoints/rewind
3. **Permissions & settings**: permission modes, allow/ask/deny rule syntax (`Bash(npm test:*)`, `Edit(src/**)`, `Read(./.env)`), deny > ask > allow, settings scopes and precedence, sandboxing
4. **Memory & context**: CLAUDE.md hierarchy (user / project / local / nested), `@` imports, `/init`, `/memory`, `/context`, compaction
5. **Workflows**: explore → plan → code → commit, plan mode, TDD with Claude, thinking/effort, reviewing diffs
6. **Commands & skills**: built-in slash commands, custom skills (`SKILL.md`), output styles
7. **Subagents**: built-in agents, custom `.claude/agents/`, parallel work, model choice per agent
8. **Hooks**: events, matchers, exit codes and JSON output, blocking a tool call, formatting after edits
9. **MCP**: servers, scopes, `.mcp.json`, MCP tool names in permission rules
10. **Plugins & team setup**: plugins, marketplaces, sharing settings in a repo
11. **Automation**: headless `claude -p`, output formats, the Agent SDK, GitHub Actions, worktrees for parallel sessions

## Architecture (target)

- **Shell** (copy from `../PandasLab101`): routes `[lang=lang]/` → home, `[chapter]/`, `[chapter]/[module]/`,
  `lab/` (Config Lab), `explorer/` (Session Explorer), `missions/`, `missions/[id]/`; `modules/registry.ts`
  (`import.meta.glob`), `chapters.ts`, `i18n/{en,de}.ts` (`satisfies`), `ui/` (TryThis, DocLink, DocsBox,
  ChapterArt), `app.css` tokens, `scripts/screenshot.mjs`, `scripts/a11y-audit.mjs`, `.github/workflows/deploy.yml`.
  Add a branch to `switchLangHref` for each new top-level route.
- **Modules**: `src/lib/modules/<chapter>/<slug>/` with `meta.ts` (`order`, `title`, `summary`, `docs`),
  `content.{en,de}.md`, optional `Lesson.svelte` and `Art.svelte`, and a `<slug>.test.ts` that pins the text's
  claims through the simulators. Config snippets (JSON, shell, markdown) go in `examples.ts` as `String.raw` (mdsvex
  braces rule). New: `<TerminalTask>`, which shows the command or prompt to try in the starter repo, the expected
  outcome, and a "what you might see instead" note.
- **`src/lib/docs/claudeCode.ts`**: typed page names → URLs (`ccDoc('hooks')`, anchors), same pattern as
  `PandasLab101/src/lib/docs/pandas.ts`; `check_doc_links.mjs` adapted from PandasLab.
- **`src/lib/sim/`** (pure TS, UI-free, each part with a `README` comment that cites the docs pages and the pinned version):
  - `settings/`: the scopes (managed, CLI, local, project, user) → the merged effective settings, with a record of which file each value came from.
  - `permissions/`: parse rules for Bash prefixes, path globs for Read/Edit, `WebFetch(domain:)` and `mcp__server__tool`. `decide(toolCall, settings, mode)` → `{ decision, rule, source, reason }`.
  - `memory/`: given a cwd, the files touched and a virtual file tree → which CLAUDE.md files load, in which order, with imports resolved.
  - `hooks/`: given an event, a tool call and the hook config → which hooks fire, and the effect of their exit code or JSON output (block, feedback, continue).
  - `context/`: a token budget per part (system, tools, MCP, memory, messages) and when compaction triggers.
  - `session/`: `runSession(script, config) → Trace`, one record per step (prompt, tool call, permission, hooks, result, context). It is built only from the parts above, like ETLLab's `runPipeline`. The UI only renders traces.
  - `vfs.ts`: a virtual `.claude/` + repo tree, seeded from `starter/sleeper/`.
- **Fixtures**: `scripts/record.mjs` copies the starter repo to a temp folder, writes a given `.claude/settings.json`
  (and hooks), runs `claude -p` with a fixed prompt and `--output-format stream-json`, and saves the result to
  `src/lib/sim/__fixtures__/<case>.json` with the Claude Code version. It records tool calls, `permission_denials` and
  hook effects. `fixtures.test.ts` checks that the simulators agree, and warns when a fixture's version differs from the pinned one.
- **Config Lab** (`lib/lab/`): a file editor for the virtual `.claude/` (CodeMirror JSON/markdown, as in SQLLab's
  editor), a scenario list (tool calls on the Night Train repo), and a "why" panel built from the `sim` records.
  It has presets, each the reference setup with one thing changed, as in ETLLab's explorer.
- **Session Explorer** (`lib/explorer/`): a step player over a `Trace` (as in ETLLab's explorer: `captions.ts`, `text.ts` with `de: Text`)
  showing the context bar, permission prompts and hook firings. You change the config and replay.
- **Missions** (`lib/missions/`): one file per chapter. A goal is a check over simulator output (for example "this
  rule set allows `npm test` and denies `git push`"). `missions.test.ts` plays each reference solution.

## Phases

### Phase 0 – Setup ✅ (2026-12-23)

- [x] `git init`; shell, ui, i18n, scripts, configs and CI copied from PandasLab101 (lock kept in step; SQL, Python,
      d3 and highlight.js uninstalled); Python, SQL, frame, data, viz and editor parts removed; base path `/ClaudeLab101`
- [x] Chapters 0–11 in `chapters.ts`; placeholder routes `lab/`, `explorer/`, `missions/` (`ui/Placeholder`);
      placeholder `ChapterArt` (a terminal per chapter colour)
- [x] `lib/docs/claudeCode.ts` (31 pages, EN + DE titles; German docs keep the English anchors), `DocLink`/`DocsBox`
      in the reader's language, registry test (docs + a `<slug>.test.ts` per module), link checker for pages and anchors
- [x] `sim/permissions` core: rule parsing, Bash wildcards / compound commands / wrappers / variables / read-only
      set / acceptEdits commands, gitignore-style Read/Edit paths with their anchors, protected paths, WebFetch
      domains, tool-name globs; modes default, acceptEdits, dontAsk, bypassPermissions. 46 tests from the docs' tables
- [x] First module `permissions/allow-deny` (rule tester `Lesson.svelte`, `TerminalTask`, TryThis answers pinned)
- [x] `CLAUDE.md`, `PLAN.md`; check / lint / test / build green; a11y audit light + dark at zero violations

### Phase 1 – Starter repo & recording

- [x] `starter/sleeper/`: a small TS repo for the night-train line, with `node --test` tests, a `.env` (fake values) and
      `.env.example`, a flaky test, a legacy module, a migration (`npm run db:migrate`) and a CI workflow; a build step
      (`scripts/zip_starter.mjs`) zips it into `static/downloads/` (gitignored); then set `STARTER_ZIP`
- [x] `lab/<module>.json` per module with a terminal task, started with `claude --settings lab/<module>.json`
      (first: `lab/allow-deny.json` = the settings in `permissions/allow-deny/examples.ts`; a test keeps them equal)
      Done: zero-dependency TS (type stripping, `node:sqlite` migrations), legacy `src/legacy/tariff.cjs`, flaky
      `test/upgrade.test.ts` (~1 in 10), couchette fares left as a TODO for later tasks; the zip is a git repo
      with one commit and `.env` untracked. `starter/starter.test.ts` runs the starter's tests and migrations and
      checks every `--settings lab/….json` a module names
- [x] `scripts/record.mjs` (`--dry-run` prints the runs), cases in `sim/__fixtures__/cases.ts`, `fixtures.test.ts`
      (skipped while there are no fixtures). Runs use
      `--setting-sources project --permission-prompts none --model haiku`, so a fixture tells "runs" from
      "refused", not ask from deny
- [ ] Record the first fixtures (9 cases: allow/ask/deny on Bash, Read and Edit). **Deferred**: not run yet, by
      choice. Before recording, update `claude`, bump `CC_VERSION`, and check the field names of the
      `permission_denied` system message that `record.mjs` guesses (`message` / `reason`)

### Phase 2 – Simulator core ✅ (2026-12-23)

Each part pinned by unit tests from the docs' own examples (fixtures once recorded).

- [x] `sim/settings` (`resolve.ts`): five levels, scalars by level, objects key by key, lists merged with a level
      per entry, `fallbackModel`/`modelPicker` whole, restrictive `true` exceptions, broken files and malformed
      rules, `defaultMode` limits for project/local, trust for project allow rules,
      `allowManagedPermissionRulesOnly`; `permissionRules()` feeds `decide`. 16 tests
- [x] `sim/vfs` (path → text, `ancestors`, `filesUnder`) and `starter/files.ts` → `starterVfs()` (the starter repo via
      `import.meta.glob`, dot-folders included; a test keeps it equal to the repo's files)
- [x] `sim/memory` (`load.ts`): managed/user/project/local, ancestors top-down without `/`, subdirectories on
      touch, `@` imports (relative, `~/`, four hops, code spans, `\ `, external-import approval), comment
      stripping, `.claude/rules/` with `paths` (brace expansion, user rules first), `claudeMdExcludes`,
      AGENTS.md and the four `instructionFiles` values. 22 tests. The order within one directory is assumed
      (the docs don't give it): CLAUDE.md, .claude/CLAUDE.md, rules, CLAUDE.local.md, AGENTS.md
- [x] `sim/hooks` (`run.ts`): SessionStart, UserPromptSubmit, PreToolUse, PostToolUse(Failure), Stop; matchers
      (all / exact list / regex), `if` (the docs' Bash table, file paths), the stdout × exit-code table, per-event
      combining (deny > defer > ask > allow, block, context, `continue: false`), `decideWithHooks` (deny and ask
      rules hold after a hook's allow, a blocking hook beats allow rules, `updatedInput` re-checked),
      `disableAllHooks`/`allowManagedHooksOnly`. Hooks don't run: a scenario gives each handler's exit code and
      output. 24 tests
- [x] `sim/context` (`budget.ts`): items by part, the docs' timeline table (22,225 → 10,195 after `/compact`),
      what survives compaction, the auto-compact window (env > flag > `/autocompact` > `autoCompactWindow` >
      default; `auto` = 400K on native-1M models, 200K otherwise; compaction ~33K below the window). 8 tests
- [x] `sim/permissions` (complete): working directories (`additionalDirectories`, `sessionEnv()` from settings,
      the block-outside keys, Bash path arguments outside them, `Edit(*)` only inside), plan mode without the
      classifier (assumed: allow rules approve commands, edits always wait), critical-path `rm` (targets,
      variables, substitutions, nested and `sh -c`), redirect and `tee` targets checked as edits, `!` negations,
      `param:value` rules (built-in and MCP), `mcp__server` rules, `Agent(name)`, AskUserQuestion, WebFetch
      inner wildcards, the newer protected files and the `.claude` exceptions, `cd` + `git`, the
      10,000-character limit; hooks: a hook allow doesn't approve these or non-read-only calls in plan mode.
      84 + 3 tests. Left out (in `decide.ts`): auto mode, symlinks, network paths, preapproved domains, mods

### Phase 3 – Chapters 2–4 (first session, permissions & settings, memory & context) ✅ (2026-12-23)

One module per item, each with one example, a `<TerminalTask>` (and its `lab/<slug>.json` where it needs
settings) and its claims pinned in `<slug>.test.ts`. Chapter 3 first (strongest simulator support), then 4, then 2.

- [x] `permissions/allow-deny` (10): the three lists, deny → ask → allow, compound commands (Phase 0)
- [x] `permissions/modes` (20): default, acceptEdits, plan, dontAsk, bypassPermissions; Shift+Tab; what each mode
      does with a call no rule matches; what still asks in bypass (sim/permissions). Auto mode (the built-in
      starting mode since v2.1.283) is explained, not simulated; so every prompt `<TerminalTask>` names its
      mode with `--permission-mode` (`starter.test.ts` checks it; allow-deny now starts in `default`)
- [x] `permissions/paths` (30): Read/Edit patterns and their four anchors, `.env` deny, protected paths, working
      directories and `additionalDirectories` (sim/permissions). Done as: a matcher over the repo tree
      (presets for the four anchors and the allow/deny depth difference) and what `Read(.env)` reaches
      (file tools, `cat`/`head`/`tail`/`sed`, not `grep -r` or `node --env-file`). The starter gained
      `tools/agency-export/` (own `src/` and `.env`) for the depth cases
- [x] `permissions/settings-files` (40): the five levels, which file wins, lists merged across levels, local vs
      project, `--settings` (sim/settings). Done as: an editable stack of the five files (user allows
      `git push`, project denies it and asks before migrations, local allows them and tries
      `bypassPermissions`), what is in effect with its level, what was overridden or ignored, a trust
      toggle. Terminal task: a hand-written local allow loses to a `--settings` deny; `/status`
- [x] `memory/claude-md` (10): which CLAUDE.md files load at start and which on touch, user / project / local,
      `/init`, `/memory` (sim/memory). Done as: a session timeline (start in `sleeper/` or `migrations/`,
      clickable Read/Write calls, the text that reaches Claude). The starter gained `CLAUDE.md` and
      `migrations/CLAUDE.md`; the terminal task checks `/context all` before and after a read there
- [x] `memory/imports-rules` (20): `@` imports and `.claude/rules/` with `paths` (sim/memory). Done as: the
      session timeline with editable CLAUDE.md (imports the README), CLAUDE.local.md (an external import,
      approval toggle) and the two rules. The starter gained `.claude/rules/testing.md` (no `paths`) and
      `.claude/rules/fares.md` (fares, legacy tariff, fare tests); `memory/claude-md` leaves them out
- [x] `memory/context` (30): what fills the window, `/context`, `/compact` and what survives it, auto-compact
      (sim/context). Done as: a Night Train session on a step slider (fares task, then four batches of
      booking logs), a bar of the window with the compaction mark, `/autocompact` field, `/compact`
      button; the list strikes through what a compaction summarized away. Terminal task: the memory
      files before and after `/compact` (`fares.md` gone, `testing.md` kept)
- [x] `first-session/start` (10): starting `claude` in the repo, reading tool calls, what runs and what asks by
      default (sim/permissions in default mode). Done as: a first session in Manual mode with no rules, two
      prompts (explore: only reads and read-only commands; change: grep/Read/git diff run, Edit and
      `npm test` ask), each call as `Tool(input)` with its reason, plus your own call (`Read(~/…)`, plain
      commands as Bash). Searches are Bash `find`/`grep` (Glob and Grep are absent on macOS/Linux). Terminal
      task: trust dialog, reads without asking, the prompt before `npm test`
- [x] `first-session/approve` (20): the prompt's answers, "don't ask again" and the rule it saves, Esc
      (sim/permissions + sim/settings). Done as: the start module's task with two prompts to answer (Edit:
      Yes / rest of session / No / No + comment / Esc; `npm test 2>&1 | tail -20`: adds don't ask again and,
      with an "auto mode available" toggle, switch to auto); the transcript shows what ran, what you refused
      and where the turn stopped; the local file it writes and the next session read through sim/settings.
      New `sim/permissions/prompt.ts` (offered answers, saved rules per subcommand up to 5, one-time-only
      prompts, effects; 14 tests); `decide` now needs an exact rule for exec wrappers and find actions.
      Assumed: a saved rule is `Bash(<subcommand> *)` (the docs' one example), the rest-of-session label
- [x] `first-session/resume` (30): `--continue`, `--resume`, `/clear`, checkpoints and rewind (sim/context; what
      rewind can't undo). Done as: a three-prompt session (Claude edits `src/cabins.ts` and a test, a `sed`
      renames `PLACES` in `cabins.ts` and `seatmap.ts`, `db:migrate` creates the database, you edit
      `cabins.ts` and `fares.ts`), the rewind menu and its three restore actions, per file restored / stays /
      your change lost. New `sim/session/checkpoints.ts` (rewind) and `resume.ts` (`--continue`, `/clear`,
      mode on resume, flags to pass again); 13 tests. Phase 5's `runSession` joins them in `sim/session/`

### Phase 4 – Config Lab ✅ (2026-12-23)

Build a `.claude/` setup for the `sleeper` repo, fire Night Train tool calls at it, and see which level, rule,
hook or memory file decides each one and why. Everything comes from the existing simulators; the lab adds no
behaviour of its own. Shape as in the architecture section (file editor, scenario list, "why" panel, presets).

- [x] `lib/lab/setup.ts`: a setup = the five settings levels (managed, `--settings`, local, project, user) as
      text, hooks inside them, the start directory, the mode flag and the trust toggle; the reference setup
      (the `sleeper` project settings plus a small user file and one PreToolUse hook) and the memory files
      from `starterVfs()`
- [x] `lib/lab/run.ts`: `runScenario(setup, call) → Record`, pure: `resolveSettings` → `permissionRules`,
      `sessionEnv`, starting mode → `decideWithHooks`; the record holds the decision, the reason code, the
      rule with its level and file, the hook and its effect, the overridden and ignored values that
      mattered, and the memory files loaded for the call's path (`sim/memory`). `lab.test.ts` pins it
- [x] Scenarios (`lib/lab/scenarios.ts`): about 12 Night Train calls (reads, `.env`, edits, `npm test`,
      `db:migrate`, `git push`, a compound command, a path outside the repo, WebFetch) plus your own call;
      move `parseCall`/`callLabel` from `first-session/start/call.ts` to `sim/permissions/call.ts` for this
- [x] Presets (`lib/lab/presets.ts`): the reference setup with one thing changed, each with the outcome it
      shows pinned in `lab.test.ts`, e.g. a local allow under a project deny, `defaultMode: acceptEdits`,
      a hook that blocks `git push`, an untrusted folder, `--settings` deny over local allow, a `/`-anchored
      Read rule
- [x] File editor: CodeMirror per file as in `../SQLLab101/src/lib/editor/codemirror.ts` (dynamic import on
      mount), JSON and Markdown modes; add `@codemirror/lang-json` and `@codemirror/lang-markdown` with
      `npm install` at the siblings' versions, never by regenerating the lock. Broken JSON shows the
      resolver's "ignored" reason instead of breaking the page
- [x] "Why" panel: per call the decision chip (`--good` / `--series-2` / `--critical`), the path through
      `decide` as steps (deny → ask → … → mode fallback) with the step that decided marked, the deciding
      rule and its file, the hook's effect, and the CLAUDE.md files in play; worded from reason codes in i18n
- [x] Route `lab/` replaces the placeholder; EN/DE strings; extend `labHref(lang)` with an optional preset so a module can open the lab
      on a preset, and the Phase 3 modules link their matching preset
      Done as: presets picker with notes, trust toggle, `--permission-mode` select, the file editor, each
      PreToolUse hook's exit code, the 14 scenarios with live decisions plus your own call, the why panel.
      Links: allow-deny → localAllowUnderDeny, modes → acceptEdits, paths → userSlashAnchor, settings-files →
      cliDenyOverLocalAllow, start → untrusted, claude-md and imports-rules → reference; approve, resume and
      context have no lab link (hookBlocksPush and disableAllHooks wait for the hooks chapter)
- [x] Verify as for modules: check, lint, test, EN/DE, light/dark, `W=500`, axe at zero

### Phase 5 – `sim/session` + Session Explorer ✅ (2026-12-23)

Step through a scripted Night Train session: your prompts, Claude's tool calls and texts. The script fixes
what Claude tries; the setup decides what happens (hooks, permission decisions and prompts with your
answers, instruction files loading, the context filling up and compacting). Change the setup, replay.

- [x] `sim/session/run.ts`: `runSession(script, config) → Trace`, pure, built only from the other
      simulators: SessionStart hooks and the launch memory and context; per turn UserPromptSubmit
      (a block drops the prompt), per tool call PreToolUse → `decideWithHooks` → prompt and your answer
      (`promptFor`/`effectOf`: "don't ask again" writes the local file and the rules reload; No stops
      the turn, No with a comment and a denial lead to the step's `ifRefused` steps), PostToolUse or
      PostToolUseFailure, instruction files loaded by touches, file changes; Stop hooks; auto
      compaction before a model request past the trigger (`autoCompactWindow`, SessionStart `compact`).
      Moves `hookConfig` to sim/hooks and the starting mode to sim/settings (lab/run.ts uses them).
      `toConversation(trace)` feeds checkpoints.ts. Pinned in `session.test.ts`
      Done as: `run.ts` + `run.test.ts` (20 tests); the `Setup` type moves to `sim/session/setup.ts`
      (the lab re-exports it), `sim/hooks/config.ts`, `sim/settings/mode.ts`. Assumed: compaction is
      checked before each of Claude's steps; a Stop block runs `ifStopBlocked` once; No/Esc end the
      turn without Stop hooks; a file approval for the session covers that file
- [x] `lib/explorer/`: one Night Train script (`scripts.ts`) and presets (the lab's reference setup with
      one change, each with the step whose outcome it changes, pinned in `explorer.test.ts`)
      Done as: `script.ts` (three prompts: couchette fares with the legacy hook and a test-file
      prompt; migrations with the ask rule and git push; a 150K log search, then src/fares.ts again),
      `presets.ts` (reference, acceptEdits, disableAllHooks and hookBlocksPush reuse the lab's setups;
      refuseTestEdit answers No; smallWindow sets autoCompactWindow 150000), 23 tests
- [x] Captions and wording (`text.ts` EN/DE, `captions.ts` from trace events, pure, tested)
- [x] Route `explorer/`: step player, transcript up to the step, context bar with the compaction line,
      the step's detail (hooks, decision, prompt and your answer, memory loaded), the setup editor
      (reused `FileEditor`), your answers per prompt; EN/DE, light/dark, `W=500`, axe at zero
      Done as: `ContextBar.svelte`, `StepDetail.svelte`, the page (presets with notes and a link to
      the matching lab preset, trust, `--permission-mode`, files and every hook's exit code, the
      player, the transcript, your answers); `explorerHref(lang, preset)` → `?preset=`, which opens on
      the step the preset changes. Not yet: modules linking the Explorer, a rewind view over
      `toConversation`

### Phase 6 – Chapters 0–1, 5–8 ✅ (2026-12-24)

One module per item, as in Phase 3: one example, a `<TerminalTask>` (with its `lab/<slug>.json` where it needs
settings), claims pinned in `<slug>.test.ts`. Order: chapter 8 (sim/hooks exists), 5, 7, 6, 0, 1. Modules
that show a whole session link the Session Explorer (`explorer` in `meta.ts`, like `lab`). New simulators
(agents, skills) are designed in the main session from the docs first, each with its own tests.

- [x] `hooks/events` (10): events and when they fire, matcher groups, `if`, which hooks run for a call
      (sim/hooks `selectHooks`). The starter gains `.claude/hooks/protect-legacy.ts` (Node, no jq) and
      `lab/hooks.json`
      Done as: editable `lab/hooks.json` (SessionStart `startup`, two PreToolUse hooks with `if`, a
      PostToolUse fares test with `if: Edit(src/fares.ts)`, a Stop hook) against ten moments of a session.
      The starter gained `.claude/hooks/protect-legacy.ts` and `no-push.ts` (tested in starter.test.ts);
      the lab's hook commands now run them with `node`. Terminal task: `/hooks`, both blocks in acceptEdits
- [x] `hooks/exit-codes` (20): exit 0/2/other, JSON output (`permissionDecision`, `additionalContext`,
      `updatedInput`, `continue`), what each event does with a block; deny and ask rules hold over a hook's
      allow (sim/hooks `interpret`/`combine`/`decideWithHooks`)
      Done as: a matrix of ten replies of one PreToolUse hook (exit 0/1/2, JSON deny/ask/allow, exit 2 and
      exit 1 with JSON allow, broken JSON, additionalContext) × four calls (allow rule, ask rule, no rule,
      deny rule), the selected reply's output and reading, and exit 2 per event. The starter gained
      `.claude/hooks/reply.ts` (answers as `HOOK_REPLY` says) and `lab/exit-codes.json`
- [x] `hooks/after-edits` (30): PostToolUse formatting and feedback, a Stop hook that keeps Claude going until
      the tests pass (sim/session); links the Explorer
      Done as: two checkboxes (PostToolUse on Edit|Write, Stop) over one runSession script that breaks a fares
      test; the transcript reuses the Explorer's captions. sim/session gained `hookSequences` (a hook's answer
      per run) and `ifFeedback` (steps after a PostToolUse block). The starter gained
      `.claude/hooks/run-tests.ts` (failing tests → exit 2, honours `stop_hook_active`) and
      `lab/after-edits.json`. Modules can link the Explorer with `explorer` in `meta.ts`
- [x] `workflows/plan-mode` (10): explore → plan → code → commit; what plan mode lets through (sim/permissions)
      Done as: an editable `lab/plan-mode.json` and four phases: explore in plan mode, Claude's plan with
      the approval prompt (auto-accept edits → acceptEdits, manually approve → default, keep planning →
      plan), code and commit decided in the mode the answer switches to; three TryThis answers pinned
- [x] `workflows/verify` (20): give Claude a check: tests first, run them, the loop until green (sim/session)
      Done as: the starter's real cabin-split bug in `createBooking` (pinned by running it), three prompts
      (just the fix, then the tests, a failing test first) × the allow rule for `npm test`, played
      through runSession in acceptEdits; red then green as the evidence, one prompt per test run
      without the rule. Docs page `goal` added; the starter gained `lab/verify.json`
- [x] `workflows/review` (30): read the diff, checkpoints as the undo, commit with Claude
      Done as: one two-prompt session (Claude's edits and a new file, a sed rename, a migration into the
      ignored data/, your comment) against `/diff`'s turn views, `/code-review` (tracked files only),
      `/rewind` (sim/session/checkpoints) and `git restore .`; a restore's handling of a file Claude
      created is flagged as the simulator's assumption. Docs page `code-review-local` added
- [x] `subagents/delegate` (10): a subagent's own context window, what comes back (new `sim/agents`, sim/context)
      Done as: the Explorer's logs question made real: `scripts/make_logs.mjs` writes a month of booking
      logs into the starter's `logs/` (kept out of the app bundle; the Explorer's 150K grep is pinned
      against them). Claude itself, Explore or general-purpose × a summary or every failing line: both
      context windows (sim/agents/startup, sim/context), what the subagent starts with, what comes back
- [x] `subagents/custom` (20): `.claude/agents/*.md` frontmatter (tools, model, permissions), which agent
      Claude picks, built-in agents (sim/agents)
      Done as: the starter's `.claude/agents/fare-reviewer.md` (editable) with an optional user-level file
      of the same name, your session's mode and foreground/background: which file wins or why one is
      skipped, unknown fields, and the model, mode and tool pool with a reason for each removed tool.
      Which agent Claude picks on its own (from descriptions) isn't simulated; the text covers naming
      it and `@agent-…`
- [x] `skills/commands` (10): built-in slash commands you've met so far, in one place
      Done as: a prompt box over the new `sim/commands` (a catalog of the 15 commands the modules used
      plus a few from the docs' examples, with aliases, Skill/built-in, hidden and immediate; the menu's
      matching rules; what Enter does: run now, queued after the turn, Unknown command, or a prompt) and
      a table of the met commands by the docs' workflow stages, each linking its module. 16 sim tests.
      Assumed: the order of several matches, what counts as a close match after a typo, that the menu
      only filters before the first space. Terminal task: `/clera`, then `/new`
- [x] `skills/skill-md` (20): `SKILL.md`, descriptions at startup, the body on invocation, what compaction
      keeps (new `sim/skills`, sim/context)
      Done as: the starter's `.claude/skills/quote/SKILL.md` (editable; named arguments, an `!` line
      running the new `scripts/quote.ts --routes`, `allowed-tools` for that script) against four
      messages (`/quote` with all or one argument, a matching question, `/quote` later in the
      message): the listing line, the `/` menu, who invokes, the rendered text or why it aborts, and
      what a compaction brings back with 0–6 later skills. New `sim/skills` (frontmatter, listing,
      invocation, substitutions, `!` commands checked through sim/permissions, lifecycle caps; 30
      tests); sim/context `compact` now applies the 5K/25K caps. Assumed: a skill that no longer
      fits the 25K budget drops with every older one; which arguments Claude passes is an example
- [x] `skills/output-styles` (30): output styles and where they sit in the context
      Done as: the starter's `.claude/output-styles/timetable.md` (editable, keeps the coding
      instructions) picked by `/output-style` or the `outputStyle` setting, on `claude-opus-5-5` (shorter system
      prompt) or `claude-sonnet-4-6` (full), with `CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT`, at the start or
      switched mid-session: the active style and what the command saves, the system prompt's sections
      (the coding section kept, dropped or absent), where the style sits (system prompt or a message),
      who follows it (main, fork, not subagents). New `sim/styles` (15 tests). Assumed: an `outputStyle`
      that names no style leaves Default, `/output-style` with an unknown name changes nothing, a
      mid-session switch keeps the system prompt the session started with (read from prompt-caching).
      Docs page `prompt-caching` added; the docs render the frontmatter table's anchor as `#frontmatter`
- [x] `claude/models` (10): models and their windows, when to use which (sim/context `models`)
      Done as: how you start (account, `model` setting, `--model`, `/model`, `--effort`, 1M context
      off) against the model and the source that picked it, its window and compaction point, effort
      levels and level, and thinking; the docs' alias guidance with a sleeper job each. New
      `sim/models` (aliases now Opus/Sonnet 5.6, model priority, account defaults, windows, effort,
      thinking; 16 tests) replaces sim/context's model table and sim/agents' aliases (subagent
      `sonnet` is now Sonnet 5.6). The 5.6 models need v2.1.354, newer than CC_VERSION
- [x] `claude/tokens` (20): tokens, the context window, what each part costs (sim/context)
      Done as: tokens and the prompt cache (the window itself is `memory/context`): two sleeper
      prompts as eight requests (one per tool round) on Opus 5.6, your account (1h or 5m cache) and
      what you do between the prompts (nothing, a 15-minute break, `/model sonnet`, `/effort high`,
      `/compact`), `DISABLE_PROMPT_CACHING`: per request what is sent, read, written, output and its
      list price. New `sim/cache` (prefix match per model and effort key, TTL order, misses, the
      compaction rebuild, API list prices incl. the docs' `/usage` example; 11 tests). Assumed: every
      new input token is a cache write (Claude Code marks the end of each request); output size
      doesn't change with effort. Terminal task: `/usage`'s `Prompt cache (main)` line, then a
      session-only switch to Sonnet
- [x] `claude/tool-loop` (30): the agentic loop, tool calls and results (sim/session); links the Explorer
      Done as: a question (gathers only: two reads, three requests) or the couchette change (gather,
      act, verify fails on the starter's `couchettes have no fare yet` test, act, verify passes: seven
      requests), each step with its phase, Claude Code's handling and the context, worded by the
      Explorer's captions. During the first test run you wait, press Esc (canceled, fares edit kept,
      no Stop hooks) or queue a message (read after the run, same turn). The test failure and the fix
      are pinned by running the starter's tests on a copy. sim/session gained `interject` (Esc,
      queued message; `canceled` status, `queued` event; the Explorer captions both). The starter
      gained `lab/tool-loop.json`
- [x] `prompting/specific` (10): say what, where and how you'll know it worked; point at files with `@`
      Done as: tool-loop's couchette prompt taken apart: what (the rate, not in the repo: Claude asks),
      where (not said: a Grep first; the path: a Read; `@src/fares.ts`: neither, the file comes with
      the message, same tokens, one request fewer) and the check (without it the fares tests fail
      unseen, pinned on a copy of the starter). A second panel points one `@` at four targets with
      CLAUDE_CODE_DISABLE_FILE_MENTIONS set nowhere, in the shell, user or project settings. New
      `sim/mentions` (file, listing, path only: denied, binary, over 256 KB or the token limit,
      disabled; where the variable counts; 17 tests); sim/session resolves a turn's `mentions`
      (prompt event `mentions`/`memory`, captioned in the Explorer); sim/memory gains a `Mention`
      touch (the folders' CLAUDE.md files, no path-scoped rules). Assumed: path-only for denied and
      oversized files, a one-level listing. The starter gained `lab/specific.json`
- [x] `prompting/plan-first` (20): ask for a plan, iterate, course-correct with Esc
      Done as: the fare breakdown in the agency export, with a fact only you know (the agencies parse
      six CSV columns). Straight in, Claude adds two columns and the tests pass; then a follow-up
      correction (12 requests, the attempt stays in the context), `/rewind` with Restore code and
      conversation and a better prompt (16, all three files restored), `/clear` and a better prompt
      (15, the files keep the attempt), or a plan you correct before any code (10 requests, 3 edits).
      All four end with the same files; both code versions are pinned by running the starter's tests
      on a copy. Esc is covered by claude/tool-loop and named in the text. The starter gained
      `lab/plan-first.json`

### Phase 7 – Missions ✅ (2026-12-24)

A mission is a Night Train job you solve by editing a setup's files in the Config Lab's file editor.
Its goals are checks over the simulators (a call's decision through `runScenario`, optionally with the
reason or the settings level of the rule that decides; what `loadMemory` puts in context at launch or
after a touch), evaluated live as you type, each with what happens now. One file per chapter, as in
PandasLab; `missions.test.ts` plays each mission: its start misses at least one goal, its solution
reaches all of them.

- [x] Engine and pages: `lib/missions/` (types, checks, progress in localStorage), `missions/` and
      `missions/[id]/` (story, goals with their current outcome, the lab's `FileEditor`, hints, the
      solution per file, restart), `missionHref`, chapter pages list their missions. First missions:
      permissions (the team's rule set in the shared project file), memory (seat-map notes as a
      path-scoped rule), hooks (a freeze hook with a matcher and `if`)
      Done as: `permissions-team-rules` (seven goals, three need a rule in `.claude/settings.json`, two
      guards that `Bash(*)` or acceptEdits break), `memory-seat-map-rule` (a **Seat maps** section moved
      from CLAUDE.md into an empty `.claude/rules/seatmap.md` with `paths`; launch, three touches,
      `src/fares.ts`, the Commands section), `hooks-timetable-freeze` (a `*` freeze hook that blocks
      reads and tests too, split into `Edit|Write` and a Bash group with `if`; the goals ask for
      `hookDeny`, so a deny rule doesn't count). The freeze hook is the app's own (not in the
      starter); hookResults say it always exits 2. Progress stores completed missions only, since
      goals are live. `ui/Placeholder` removed. German editor text no longer hyphenates
- [x] Missions for chapters 0 and 5 (settings the simulators read: model and effort, plan mode as
      `defaultMode`)
      Done as: `claude-sonnet-for-sleeper` (model and effortLevel in the project file; your user
      file's `effortLevel: high` never counted, since a top-level user `effortLevel` is ignored for
      5.5+ models; `--model opus` at high; `--effort low` as the guard) and `workflows-plan-first`
      (plan as `defaultMode` in the local file over your user file's acceptEdits; the edit waits,
      `npm test` runs, the user and project files keep their values). New check kinds `session`
      (sim/models), `mode` (startingMode), `setting` (one file's value). sim/models gained
      `settingsEffort` (modelSettings over effortLevel per file, the highest file decides, the user
      rule; 6 tests from settings-reference). Assumed: a `modelSettings` key matches when it resolves
      to the model as an alias or ID
- [x] Missions for chapters 6 and 7: the editor gains a skill's `SKILL.md` and an agent file
      Done as: `skills-fare-check` (a `/fare-check` skill whose `` !`node --test test/fares.test.ts` ``
      aborts, since an injected command never asks; `allowed-tools` for the skill only, the team's
      settings still ask; `disable-model-invocation` so Claude can't start it) and
      `subagents-read-only-reviewer` (`fare-reviewer` without `tools` gets Edit and Write; `tools`
      or `disallowedTools`, `model: sonnet` under an Opus 5.6 session). `Setup.files` holds other
      files (skills, agents), listed by the lab's editor as a third group; check kinds `skill`
      (sim/skills: who invokes, `refused`, rendered with your rules, `injects`) and `agent`
      (sim/agents: registry from `.claude/agents/`, tool pool, model). The docs don't say whether
      `$ARGUMENTS` is substituted inside a `!` command (sim/skills: no), so no mission relies on it
- [x] Missions for chapters 1–2, or a note why they have none
      Done as: `prompting-mentions-back` (`@` gives only paths: CLAUDE_CODE_DISABLE_FILE_MENTIONS=1
      in your user file; a teammate's `"0"` in the project's `env` never counts; `@.env` stays a path
      through the Read deny) and `first-session-tidy-answers` (a local file of saved answers with
      `Bash(git *)` and `Bash(rm *)`, narrowed to `git commit *` and `rm data/sleeper.db`; the
      project's ask rule already holds `db:migrate`). Check kind `mention` (sim/mentions on the
      starter's files). Every chapter 0–8 now has one mission; chapters 9–11 get theirs in Phase 8

### Phase 8 – Chapters 9–11, chapter art, polish, a11y, deploy

Modules as in Phase 6 (one example, a `<TerminalTask>`, claims pinned in `<slug>.test.ts`); new
simulators designed from the docs in the main session first. Order: 9, 10, 11.

- [x] `mcp/servers` (10): local / project / user scope, same name → the highest scope's whole entry,
      `.mcp.json` approvals (asks, `enabledMcpjsonServers` / `enableAllProjectMcpServers` ignored from the
      project and local files until you trust the folder, `disabledMcpjsonServers` from any file,
      `claude -p` loads without asking), `${VAR}` / `${VAR:-default}` expansion and credential variables
      Done as: new `sim/mcp/servers.ts` (`loadServers`, 15 tests pinned to mcp#… and settings-reference);
      the team's `.mcp.json` (timetable + a remote tickets server with `${TICKETS_TOKEN}`) and a project
      file approving timetable, against trust, `claude`/`claude -p`, the token and your local tickets
      entry. The starter gains `tools/timetable-mcp.ts`, a zero-dependency stdio MCP server
      (`departures`, `route`), tested over stdio in starter.test.ts; the terminal task adds it with
      `claude mcp add --scope project` and approves it at startup
- [x] `mcp/permissions` (20): `mcp__server__tool` in allow/ask/deny rules (server-wide, `mcp__*` only in
      deny/ask, parameter rules)
      Done as: the timetable and tickets tools against the project's rules (`mcp__timetable`,
      `mcp__tickets__search`, a deny on `mcp__tickets__cancel(booking:GRP-*)`) in every mode; `refund` is
      marked `requiresUserInteraction`, now in sim/permissions (`mcpInteraction` / `…DontAsk`: asks over
      allow rules and in bypassPermissions, refused in dontAsk). Skipped rules (MCP allow with
      parentheses, server-wide or pattern parameter rules) are listed. The starter gains
      `lab/mcp.json` and `lab/mcp-permissions.json`; the terminal task runs with `--strict-mcp-config`;
      starter.test.ts also checks `--mcp-config` files
- [x] `plugins/install` (10): a plugin's parts, namespaced skills (`/plugin:skill`), `enabledPlugins`,
      marketplaces (`extraKnownMarketplaces`)
      Done as: new `sim/plugins/plugins.ts` (`loadPlugins`: `enabledPlugins` merged per id, managed
      `false` blocks, no entry stays off, install records, the trust gate on the repo's marketplaces
      and `true` entries, `--plugin-dir` name conflicts; `installPlugin` needs a known marketplace and
      writes the scope's file; component names), 15 tests pinned to plugins/loading, plugins/install,
      plugins/components and settings-reference. The team's `.claude/settings.json` declares
      `nighttrain-tools` and enables `cabin-tools`, against your user and local files, trust, the
      install and a `--plugin-dir` copy. The starter gains `plugins/` (marketplace + `cabin-tools`
      with a `seat-map` skill and a `berth-checker` agent); the terminal task adds it with
      `claude plugin marketplace add ./plugins` and installs at local scope
- [x] `plugins/team-setup` (20): what goes into the repo (`.claude/settings.json`, `.mcp.json`, agents,
      skills, `CLAUDE.md`) and what stays yours (local files, `~/.claude.json`)
      Done as: new `sim/team/share.ts` (`classify` from claude-directory#file-reference's Commit column,
      `ignoredBy` with git's pattern rules and the excluded-parent rule, `writeLocalSettings` adding
      `**/.claude/settings.local.json` to the global excludes, `share` with what each file does in a
      teammate's clone), 12 tests. Your repo and home files against the starter's `.gitignore` and
      whether Claude Code or you created the local settings file; `CLAUDE.local.md` is the file that
      leaks. The terminal task creates `CLAUDE.local.md` by hand and has Claude check
      `git status --ignored` and `git check-ignore -v`. New docs page claude-directory
- [x] `automation/headless` (10): `claude -p`, output formats, permissions without prompts
      (`--allowedTools`, `dontAsk`), project servers loading without asking
      Done as: new `sim/headless/run.ts` (`parseCommand` for `-p`, `--allowedTools` /
      `--disallowedTools` as arguments or comma lists, `--permission-mode`, `--output-format`,
      `--bare`; `runHeadless`: the starting mode with `default` built in for `-p`, every call through
      `decide` with a would-ask call denied, startup with and without `--bare`, stdout as text, the
      json result with `permission_denials`, or stream-json lines), 12 tests. A nightly job runs
      `npm test` and writes `logs/test-summary.txt`; the command line is editable. `Write(logs/**)`
      never matches, `Edit(logs/**)` does. The terminal task runs the command itself
- [x] `automation/github-actions` (20)
      Done as: new `sim/actions/action.ts` (`runAction`: the job's `on:` and `if: contains(…)`, then
      the action's checks in the docs' order: write access with `allowed_non_write_users` needing a
      `github_token`, bots and `allowed_bots`, the API key secret and fork PRs, `id-token: write` for
      the app authentication, the trigger phrase as a whole word in interactive mode; CI on Claude's
      commits off with `GITHUB_TOKEN`; `workflowYaml`), 12 tests. The docs' workflow against six
      comments in `sleeper`; the inputs are switches and the file is generated. The terminal task has
      Claude write `.github/workflows/claude.yml` next to the starter's `ci.yml`
- [x] `automation/worktrees` (30)
      Done as: new `sim/worktrees/worktree.ts` (`startWorktree`: folder, `worktree-<name>` branch, a
      generated name, `+` for `/`, `worktree.baseRef` with the no-remote fallback; `fileInWorktree`:
      tracked files checked out, `.worktreeinclude` copying only gitignored matches, the `**/` rule
      for wholly ignored directories over sim/team's `ignoredBy`; `checkIsolation`: edits in the main
      checkout, a command starting there, git redirects through `-C`, `--git-dir`, `GIT_DIR`,
      `GIT_WORK_TREE` and `cd`, and the writes without git that still get through; `exitWorktree`),
      18 tests pinned to worktrees and settings-reference#worktree-baseref. A second session fixes a
      seat-map bug with `claude -w seatmap-fix` while your fare change sits unpushed and uncommitted;
      the name, base, `.worktreeinclude`, a command of your own and the exit state are editable. The
      terminal task writes `.worktreeinclude` with `.env`, starts in the worktree and has Claude try
      an edit in the main checkout
- [x] Missions for chapters 9–11, as in Phase 7: a new check kind where the chapter needs one
      (MCP rule names, `.mcp.json`), pinned in `missions.test.ts`
      Done as: `mcp-tickets-desk` (your local file's `disabledMcpjsonServers` holds `tickets` from when
      it was broken; approve it there instead, narrow the team's `mcp__tickets` to
      `mcp__tickets__search` so `cancel` asks, and refuse `GRP-*` cancels with a parameter rule in the
      team's file), `plugins-cabin-tools-for-everyone` (marketplace and plugin only in your user file,
      a leftover local `false`: move both into `.claude/settings.json` without your `quick-notes`;
      a teammate's machine reads only the managed and project files) and `automation-nightly-job`
      (`scripts/nightly.sh` with `Write(logs/**)` and text output: `Edit(logs/**)` and
      `--output-format json`; push and test edits stay out, so acceptEdits and skipping permissions
      miss a guard). New check kinds `server` (sim/mcp on the setup's `.mcp.json`), `plugin`
      (sim/plugins on a `Machine`: known marketplaces, installs, teammate or you) and `headless` (the
      script's `claude` line through sim/headless). The editor's third group is now "Other files",
      with JSON and plain-text files by extension
- [x] Polish: `.content :global(p)` (1.05rem) outranks a Lesson's `.note`, so notes render at body size in
      several Lessons
      Done as: one shared rule, `:where(.content) :global(p)` in the module page, so markdown paragraphs
      keep 1.05rem and any class a component puts on its paragraphs sets their size. Measured before
      and after: 11 Lessons had paragraph sizes overridden (`.note`, `.head`, `.text`, `.warn`, `.meta`,
      card paragraphs), now as written; markdown paragraphs unchanged at 16.8px. The older
      `font-size: … !important` workarounds in Lessons and TerminalTask are now redundant but harmless
      and stay
- [x] Chapter art: replace the placeholder `ui/ChapterArt.svelte` (one terminal picture per chapter colour)
      Done as: one story per chapter in PandasLab's phase pattern: the context window filling (0), a
      prompt gaining an `@` file and a check (1), a call that asks and is approved (2), a call passing
      deny and ask to an allow rule (3), instruction files loading, the rule last (4), explore → plan →
      code → commit (5), the `/` menu and a skill's body (6), a subagent's window and the summary that
      comes back (7), a hook passing one call and blocking the next (8), two MCP servers and their
      tools (9), one plugin reaching two machines (10), a clock starting a run that ends in JSON (11).
      Decisions in the app's colours
- [x] a11y and screenshots over all pages: EN/DE, light/dark, `W=500`, axe at zero
      Done as: axe over all 122 pages at zero in light and dark (after the paragraph fix; home pages again
      after the chapter art); every page at `W=500` without horizontal overflow or console errors (a script
      over all pages); screenshots of the new missions, the changed Lessons and the home grid in both
      themes and languages
- [x] Deploy: a GitHub remote (none yet), CI green on `main`, GitHub Pages live
      Done as: public repo `mhoffmann-wbs/ClaudeLab101`, Pages from GitHub Actions; the first `main` run
      green (check, lint, test, build, deploy); live at https://mhoffmann-wbs.github.io/ClaudeLab101/
      (2026-12-24)

## Additional examples (backlog)

- `automation/github-actions`: the code-review skill workflow (`plugins`, `claude_args` naming the
  inline-comment tool); the daily report on a `schedule` (attributed to the user who last changed the
  cron, default branch only); `trigger_phrase`; a new issue whose title mentions `@claude`.
- `automation/headless`: `--json-schema` and `structured_output`; piping `git diff` into `claude -p`
  (no Bash permission needed); `--permission-prompts none` and `denyInsteadOfPrompting`; a project
  ask rule in a `-p` run; `--continue` and the cost totals.
- `plugins/team-setup`: a committed key that never applies from a repository file (Scope `User` in the
  settings index); moving `/standup` from `~/.claude/skills/` into the repo;
  `claude mcp add --scope project` for the `tickets` server with `${TICKETS_TOKEN}`; a gitignored
  `CLAUDE.local.md` missing in a worktree, and `.worktreeinclude`.
- `first-session/resume`: a subagent's edits (restored only in files Claude had edited); Summarize from
  here; `/clear` then the rewind menu's previous-session entry; `/branch`.
- `first-session/approve`: a WebFetch prompt (saves `domain:`, takes no comment); a project ask rule whose
  prompt you answer with don't ask again, and it still asks; `/permissions` to remove a saved rule.
- `first-session/start`: a third prompt that looks something up on the web (WebFetch asks; a preapproved
  docs domain doesn't); starting in `migrations/`, where reading `../src` is outside the working directory
  and asks.
- `permissions/modes`: Shift+Tab into plan mode in the terminal task; `dontAsk` with `claude -p` and
  `--allowedTools` as the CI setup.
- `memory/context`: a subagent doing the log reads (its own window, only the summary comes back); an
  invoked skill body that survives compaction; a model switch (Sonnet 4.6 at 200K).
- `memory/imports-rules`: `sed -i` on a matching file doesn't load a path-scoped rule; a rule in a
  subdirectory's `.claude/rules/`; brace expansion in `paths`; `claudeMdExcludes`.
- `memory/claude-md`: a `CLAUDE.md` in a parent folder above the repo; `.claude/CLAUDE.md` instead of the
  root file; `/init` on a repo without one (and `CLAUDE_CODE_NEW_INIT`).
- `permissions/settings-files`: an `env` block merged per variable; a restrictive `true` from a project
  file holding over a managed `false`; the local file at the repo root when you start in a subdirectory.
- `permissions/allow-deny`: a WebFetch domain rule (`domain:*.example.com` vs the apex); a Read deny that also
  blocks Edit; `Bash(* --version)` as a rule with a leading wildcard.

- `skills/skill-md`: `user-invocable: false` as background knowledge (a `legacy-tariff` skill);
  `context: fork` with `agent: Explore`; a personal skill of the same name (personal beats project);
  `skillOverrides` from `/skills`; `when_to_use` past the 1,536-character cap.
- `skills/output-styles`: a style in `src/.claude/output-styles/` that wins over the root's when you
  start in `src/`; the Learning style's `TODO(human)` round; a plugin style with `force-for-plugin`;
  a custom style without `keep-coding-instructions` turning Claude into a timetable clerk (no coding).
- `claude/models`: `ANTHROPIC_DEFAULT_MODEL` and what `/model` saves for later sessions; a resumed
  session keeping its model; the effort order with `CLAUDE_CODE_EFFORT_LEVEL` and `/effort`;
  `ultrathink` for one turn; fallback models.
- `claude/tokens`: `promptCacheTtl` / `CLAUDE_CODE_PROMPT_CACHE_TTL` on an API key (sim/cache `mainTtl`
  exists); `/rewind` reading an earlier cache entry; a subagent with its own 5m cache; fast mode;
  Haiku 5.5 crossing 100K; an older model where `/effort` misses.
- `claude/tool-loop`: parallel tool calls in one request; Ctrl+Enter to send a queued message now;
  a queued `/command` held until the turn ends; `/model` mid-turn applying from the next request.
- `prompting/specific`: `be ambitious` as scope only you know; a pasted screenshot or a log piped
  into `claude -p`; the brainstorm-first interview into `SPEC.md`; two `@` files in one message; an
  `@` on a file a PreToolUse hook would have blocked.
- `prompting/plan-first`: Esc the moment Claude starts the columns; Summarize from here instead of a
  rewind; `/branch` to try the columns and the second file side by side; the interview into
  `SPEC.md`, then a fresh session; plan mode with `Ctrl+G`.
- `skills/commands`: stacking skills (`/skill-a /skill-b args`, up to six, stopping at a forked
  skill) once sim/skills exists; `/btw` as a side question that stays out of the context; `/model`
  sent mid-turn.

- `mcp/servers`: a plugin server or claude.ai connector deduplicated by endpoint; `${ANTHROPIC_API_KEY}` in
  a remote header reading as empty; `--strict-mcp-config`; the `/mcp` toggle (`disabledMcpServers`);
  `enableAllProjectMcpServers: false` in a higher file.
- `mcp/permissions`: a server named `my.server` (`mcp__my_server__*`); `reports__v2` against `reports`; a
  parameter set to a list or object; a subagent's `tools: mcp__tickets__*`.
- `plugins/install`: a manifest name that differs from the marketplace entry name; `defaultEnabled: false`
  (installed but off); a managed `true` that locks out a `--plugin-dir` copy; a plugin MCP server's tool
  names (`mcp__plugin_<plugin>_<server>__<tool>`) in a permission rule; `@skills-dir` plugins in
  `.claude/skills/`.
- `automation/worktrees`: `claude --worktree "#1234"` (`pr-1234`); `worktree.symlinkDirectories` for
  `node_modules`; resuming a kept worktree (`claude -w <name> --resume <id>`); an `isolation: worktree`
  subagent; a "Yes, and don't ask again" in the worktree saved to the main checkout's local settings;
  `blockWritesOutsideWorkingDirectories` removing `EnterWorktree`.

## Open questions

- Does `Read(./.env)` match a nested `.env`? The docs' example row says "the `.env` file in the current
  directory", but they group `./path` with `path`, and bare names match at any depth; the simulator
  strips `./` (any depth). Record it as a fixture case; until then, modules use `.env` vs `/.env`.
- Worktree isolation: does a `cd` into the main checkout inside a command without git
  (`cd ../../.. && npm test`) trip the working-directory check? The docs list `cd` only as a git
  redirect; sim/worktrees lets it through and the module makes no claim about it. Does a
  `.worktreeinclude` pattern without `**/` (`*.db`) reach into a wholly ignored directory? The sim
  copies; no claim either.
- Read deny rules on `cat`/`head`/`tail`/`sed` operands: the docs say they "can also apply" and give no
  exact list or option handling; `bash.ts` → `namedFiles` is an assumption. Worth a fixture case too.

- The docs name newer versions (e.g. MCP parameter rules need v2.1.352) than the installed `claude` (2.1.339).
  Update `claude` before recording fixtures, and bump `CC_VERSION` with it.

## Files to reuse (copy, then adapt)

- `../PandasLab101/vite.config.ts`, `package.json`, `src/params.ts`, `src/lib/paths.ts`, `src/lib/i18n/`,
  `src/lib/modules/registry.ts` + `registry.test.ts`, `src/lib/ui/`, `src/app.css`, `scripts/screenshot.mjs`,
  `scripts/a11y-audit.mjs`, `scripts/check_doc_links.mjs`, `.github/workflows/deploy.yml`
- `../PandasLab101/src/lib/docs/pandas.ts` → pattern for `docs/claudeCode.ts`
- `../ETLLab101/src/lib/etl/` (`runPipeline` → `Trace`, `World`) and `src/lib/explorer/` → pattern for `sim/session` and the Session Explorer
- `../PandasLab101/src/lib/missions/` → mission format and the comparison/check split
- `../SQLLab101` editor (CodeMirror, dynamic import on mount) → the Config Lab file editor

## Verification

- `npm run check`, `npm run lint`, `npm test`
- `node scripts/check_doc_links.mjs` after adding docs pages or anchors
- Build + `vite preview --port 4180`, screenshots for EN/DE, light/dark and `W=500`; `a11y-audit.mjs` at zero
  violations in both themes
- Manual: download the starter zip, run `node --test` in it, then carry out one `TerminalTask` in a real Claude Code
  session and compare with the expected outcome
