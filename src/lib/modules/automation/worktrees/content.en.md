<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

Two Claude Code sessions in one checkout edit the same files. A git worktree gives the second
session its own directory and branch, with the same repository history. `claude --worktree <name>`
creates one and starts Claude in it, and while the session runs Claude Code keeps it out of your
main checkout.

You're halfway through a fare change in `sleeper`: one commit you haven't pushed, and an edit to
`src/fares.ts` you haven't committed. Then a seat-map bug comes in. In a second terminal you start
`claude -w seatmap-fix`. Change the start, the `.worktreeinclude` file and the end of the session,
and see what the worktree gets and what Claude may do in it:

<Lesson />

- **Where it goes and what it starts from.** The worktree is created under `.claude/worktrees/<name>/`
  on a new branch `worktree-<name>`. By default it branches from the remote's default branch, so
  it has neither your unpushed commit nor your uncommitted edit. With `worktree.baseRef` set to
  `"head"` it branches from your local `HEAD` and has the commit. A repository without a remote
  always branches from `HEAD`
  (see <DocLink page="worktrees" anchor="choose-the-base-branch">choose the base branch</DocLink>).
- **Only tracked files are checked out.** `.env` and the database under `data/` are gitignored, so
  a new worktree has neither. A `.worktreeinclude` file in the project root copies gitignored files
  that match its lines, in `.gitignore` syntax. A line starting with `**/` doesn't reach into a
  directory that is ignored as a whole unless the name after `**/` is in the directory's path, so
  name the directory instead
  (see <DocLink page="worktrees" anchor="copy-gitignored-files-into-worktrees">copy gitignored
  files</DocLink>).
- **Isolation.** Claude Code refuses an `Edit` or `Write` to a path in the main checkout, a command
  that runs there, and a git command whose text sends git there (`git -C`, `--git-dir`, `GIT_DIR`, a
  `cd` before git). A command without git, such as `cp`, still reaches the main checkout; only your
  permission rules and the sandbox stop it
  (see <DocLink page="worktrees" anchor="how-claude-code-enforces-isolation">how Claude Code
  enforces isolation</DocLink>).
- **Exit.** If the worktree holds no work, Claude Code removes it and its branch without asking,
  unless you named the session. With changes or commits it asks whether to keep it. Gitignored files
  don't count as work, so a `.env` you changed in there is gone with the worktree. A `claude -p` run
  is never cleaned up
  (see <DocLink page="worktrees" anchor="clean-up-worktrees">clean up worktrees</DocLink>).

The starter has no remote, so its worktrees branch from your `HEAD`, and its `.gitignore` doesn't
list `.claude/worktrees/` yet. Run `claude` once in the folder first if you haven't trusted it;
`--worktree` needs that. The start command writes a `.worktreeinclude` with one line, `.env`:

<TerminalTask
	start="echo .env > .worktreeinclude && claude -w seatmap-fix --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude says it is in `.claude/worktrees/seatmap-fix` on the branch `worktree-seatmap-fix`, and that `.env` is there. The edit doesn’t happen: Claude gets an error that names the worktree, and it tells you so. In your first terminal, `git worktree list` shows two checkouts and `git status` lists `.claude/worktrees/` as untracked. Exit the session: nothing changed in the worktree, so Claude Code removes it and its branch without asking."
	instead="If Claude Code exits with an error before the session starts, run `claude` in the folder once and accept the trust dialog, then try again. If a permission prompt for the edit comes first, accept it: the isolation check refuses the edit anyway. If Claude Code asks at exit, something in the worktree changed; choose to remove it, or run `git worktree remove .claude/worktrees/seatmap-fix` yourself."
/>

<TryThis>

- The tests need the database. Add a line to `.worktreeinclude` that copies `data/sleeper.db`. Why
  doesn't `**/sleeper.db` do it?
- Add `.env.example` to `.worktreeinclude`. Why isn't it listed as copied?
- Type `git -C ../../.. commit -am wip`, then `GIT_DIR=../../../.git git log`, then
  `echo wip >> ../../../NOTES.md`. Which one reaches your main checkout?
- Claude made no change in the worktree. What does exit do, and what happens to `.env`? What if you
  named the session?

</TryThis>

One worktree per task keeps parallel sessions from editing each other's files. Copy the gitignored
files they need with `.worktreeinclude`, add `.claude/worktrees/` to `.gitignore`, and copy out
gitignored files you want to keep before you exit.
