<!--
	The @claude workflow's inputs as switches, the workflow file they make, and for six comments in
	the sleeper repo whether the job starts, whether the action lets Claude run, in which mode, and
	whether CI runs on Claude's commits. Every outcome comes from play.ts (sim/actions); this
	component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { ActionResult, ActionStatus } from '#lib/sim/actions/action.ts';
	import { workflow } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			file: '.github/workflows/claude.yml',
			ifLine: "The job has if: contains(github.event.comment.body, '@claude')",
			idToken: 'permissions: id-token: write',
			token: 'Pass github_token: secrets.GITHUB_TOKEN',
			prompt: 'prompt (empty: interactive mode)',
			bots: 'allowed_bots (comma-separated)',
			users: 'allowed_non_write_users (comma-separated)',
			comments: 'Comments in sleeper',
			access: { write: 'write access', read: 'read access' },
			bot: 'bot',
			job: {
				notTriggered: '— the workflow doesn’t listen to this event',
				skippedByIf: '— skipped: the job’s if is false, no runner starts'
			},
			action: {
				runs: '✔ Claude runs',
				rejectedWriteAccess: '✘ run fails: the author has no write access',
				rejectedBot: '✘ run fails: bots are rejected unless allowed_bots lists them',
				noApiKey: '✘ run fails: no API key in the secrets',
				noIdToken: '✘ run fails: the Claude app authentication needs id-token: write',
				noTriggerPhrase:
					'○ the job starts, but Claude ignores it: @claude isn’t there as a whole word'
			} as Record<ActionStatus, string>,
			mode: { interactive: 'interactive mode', automation: 'automation mode' },
			ci: (yes: boolean) =>
				yes
					? 'CI runs on the commits Claude pushes.'
					: 'CI doesn’t run on the commits Claude pushes: they’re made with GITHUB_TOKEN.'
		},
		de: {
			file: '.github/workflows/claude.yml',
			ifLine: "Der Job hat if: contains(github.event.comment.body, '@claude')",
			idToken: 'permissions: id-token: write',
			token: 'github_token: secrets.GITHUB_TOKEN übergeben',
			prompt: 'prompt (leer: interaktiver Modus)',
			bots: 'allowed_bots (durch Kommas getrennt)',
			users: 'allowed_non_write_users (durch Kommas getrennt)',
			comments: 'Kommentare in sleeper',
			access: { write: 'Schreibzugriff', read: 'Lesezugriff' },
			bot: 'Bot',
			job: {
				notTriggered: '— der Workflow hört nicht auf dieses Ereignis',
				skippedByIf: '— übersprungen: das if des Jobs ist falsch, kein Runner startet'
			},
			action: {
				runs: '✔ Claude läuft',
				rejectedWriteAccess: '✘ Lauf scheitert: der Autor hat keinen Schreibzugriff',
				rejectedBot: '✘ Lauf scheitert: Bots werden abgewiesen, außer allowed_bots nennt sie',
				noApiKey: '✘ Lauf scheitert: kein API-Schlüssel in den Secrets',
				noIdToken: '✘ Lauf scheitert: die Anmeldung als Claude-App braucht id-token: write',
				noTriggerPhrase:
					'○ der Job startet, aber Claude ignoriert ihn: @claude steht nicht als ganzes Wort da'
			} as Record<ActionStatus, string>,
			mode: { interactive: 'interaktiver Modus', automation: 'Automatisierungsmodus' },
			ci: (yes: boolean) =>
				yes
					? 'CI läuft auf den Commits, die Claude pusht.'
					: 'CI läuft nicht auf den Commits, die Claude pusht: Sie entstehen mit GITHUB_TOKEN.'
		}
	};
	const s = $derived(L[lang]);

	let withIf = $state(true);
	let idTokenWrite = $state(workflow.idTokenWrite);
	let githubToken = $state(workflow.githubToken);
	let prompt = $state('');
	let bots = $state('');
	let users = $state('');
	const list = (v: string) =>
		v
			.split(',')
			.map((x) => x.trim())
			.filter(Boolean);

	const r = $derived(
		play({
			...workflow,
			ifContains: withIf ? workflow.ifContains : undefined,
			idTokenWrite,
			githubToken,
			prompt: prompt.trim() || undefined,
			allowedBots: list(bots),
			allowedNonWriteUsers: list(users)
		})
	);
	const tone = (x: ActionResult) =>
		x.action === 'runs' ? 'good' : x.action && x.action !== 'noTriggerPhrase' ? 'bad' : 'idle';
</script>

<div class="lesson">
	<div class="editor">
		<label class="check">
			<input type="checkbox" bind:checked={withIf} /> <code>{s.ifLine}</code>
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={idTokenWrite} /> <code>{s.idToken}</code>
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={githubToken} /> <code>{s.token}</code>
		</label>
		<label for="gh-prompt">{s.prompt}</label>
		<input id="gh-prompt" bind:value={prompt} spellcheck="false" />
		<label for="gh-bots">{s.bots}</label>
		<input id="gh-bots" bind:value={bots} spellcheck="false" />
		<label for="gh-users">{s.users}</label>
		<input id="gh-users" bind:value={users} spellcheck="false" />
		<p class="label"><code>{s.file}</code></p>
		<pre class="yaml">{r.yaml}</pre>
	</div>

	<div class="result">
		<h3>{s.comments}</h3>
		{#each r.results as a (a.id)}
			<article class="card {tone(a.result)}">
				<p class="meta">
					<strong>{a.event.actor}</strong>
					({a.event.bot ? `${s.bot}, ` : ''}{s.access[a.event.access ?? 'read']}) · {a.where}
				</p>
				<p class="body">{a.event.body}</p>
				<p class="status">
					{a.result.action
						? s.action[a.result.action]
						: s.job[a.result.job as 'notTriggered' | 'skippedByIf']}
				</p>
				{#if a.result.action === 'runs' && a.result.mode}
					<p class="meta">{s.mode[a.result.mode]} · {s.ci(a.result.ciOnCommits ?? false)}</p>
				{/if}
			</article>
		{/each}
	</div>
</div>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem;
		margin: 1.5rem 0;
		align-items: start;
	}
	@media (max-width: 900px) {
		.lesson {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	label[for] {
		display: block;
		font-weight: 600;
		font-size: 0.92rem;
		margin: 0.6rem 0 0.3rem;
	}
	input:not([type]),
	.yaml {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.8rem;
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-2);
		color: var(--ink);
	}
	.yaml {
		margin: 0;
		line-height: 1.45;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		margin: 0.25rem 0;
		font-size: 0.9rem;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.result {
		display: grid;
		gap: 0.5rem;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.lesson p {
		margin: 0.2rem 0 0;
		font-size: 0.88rem;
	}
	.lesson .label {
		font-weight: 600;
		margin: 0.9rem 0 0.4rem;
	}
	.lesson .meta {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
	.lesson .body {
		font-family: var(--mono);
		font-size: 0.8rem;
	}
	.lesson .status {
		font-weight: 600;
	}
	.card {
		--c: var(--border);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.5rem 0.8rem;
	}
	.card.good {
		--c: var(--good);
	}
	.card.bad {
		--c: var(--critical);
	}
</style>
