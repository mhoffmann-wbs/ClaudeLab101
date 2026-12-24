<script>
	import DocLink from '#lib/ui/DocLink.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import TerminalTask from '#lib/ui/TerminalTask.svelte';
	import Lesson from './Lesson.svelte';
	import { terminalPrompt } from './examples.ts';
</script>

The Claude Code GitHub Action runs Claude Code inside a workflow of your repository. Mention
`@claude` in an issue or a pull request, and Claude works on a runner: it reads the code, pushes a
branch and replies in a comment. Two things decide whether a comment gets that far: the workflow
file, and the action's own checks on who wrote the comment.

The `sleeper` team added the docs' workflow for `@claude` mentions
(see <DocLink page="github-actions" anchor="respond-to-@claude-mentions">respond to @claude
mentions</DocLink>). Six comments arrive. Change the workflow, and see which of them start Claude:

<Lesson />

- **Two filters before Claude reads anything.** The job's `if:` keeps runners from starting on
  comments without `@claude`; GitHub's `contains()` ignores letter case. Then the action looks for
  the trigger phrase as a complete word: `/claude` and `@claude-bot` don't count
  (see <DocLink page="github-actions" anchor="claude-not-responding-to-@claude-commands">Claude not
  responding</DocLink>).
- **Who may trigger a run.** On issue and pull request events the author needs write access to the
  repository. `allowed_non_write_users` lets named people in, and only together with your own
  `github_token`. A bot is rejected unless `allowed_bots` lists it, so bots can't trigger Claude in
  a loop
  (see <DocLink page="github-actions" anchor="who-can-trigger-runs">who can trigger runs</DocLink>).
- **Interactive or automation mode.** Without a `prompt` input, Claude answers the comment that
  mentions it. With one, Claude runs the prompt on every event the workflow lets through, mention
  or not
  (see <DocLink page="github-actions" anchor="interactive-and-automation-modes">interactive and
  automation modes</DocLink>).
- **CI on Claude's commits.** Without `github_token`, the action works as the Claude GitHub App and
  your CI runs on its pushes. GitHub doesn't trigger workflows on commits made with the default
  `GITHUB_TOKEN`, so passing that token silences your CI
  (see <DocLink page="github-actions" anchor="ci-not-running-on-claude’s-commits">CI not
  running</DocLink>). The authentication as the app also needs `id-token: write`.

You need admin access to a GitHub repository to install the action for real, with
`/install-github-app`. Have Claude write the workflow file in the starter repo first:

<TerminalTask
	start="claude --permission-mode default"
	prompt={terminalPrompt}
	expect="Claude asks before it creates `.github/workflows/claude.yml`. The file listens to `issue_comment` and `pull_request_review_comment`, has the job’s `if:` with `@claude`, `id-token: write` under `permissions`, and a step `anthropics/claude-code-action@v1` that reads `ANTHROPIC_API_KEY` from the secrets, without a `github_token`. Claude says that authors need write access and bots are rejected, and that `ci.yml` runs on Claude’s pull requests because it listens to `pull_request`."
	instead="If Claude adds a `github_token` line, ask what it does to CI on Claude’s commits. To try the workflow, push the starter to a repository of yours and run `/install-github-app` in a session there. Otherwise delete the file."
/>

<TryThis>

- Lena, who has only read access, wants Claude to add Linz. Which two inputs let Lena in? What
  happens to CI on Claude's commits after that?
- `renovate[bot]` asks Claude to update the lockfile. What lets it through?
- Write a prompt into `prompt`. Which comments start Claude now? Then remove the job's `if:`. Which
  one joins them?

</TryThis>

The workflow file decides which events start a runner; the action decides whose comment gets
Claude. Keep the `if:` and the default authentication as the docs show them, and widen access by
name with `allowed_non_write_users` and `allowed_bots`.
