<!--
	The command line of a nightly job, editable: whether it parses, the mode the run starts in, what
	loads at startup, what happens to each call Claude makes, and what the run prints. Every outcome
	comes from play.ts (sim/headless); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { FlagError, RunStatus } from '#lib/sim/headless/run.ts';
	import { toolInput } from '#lib/sim/headless/run.ts';
	import Button from '#lib/ui/Button.svelte';
	import { command as initialCommand } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			label: 'The job’s command line (run in sleeper/)',
			reset: 'Reset',
			error: (e: FlagError) =>
				e.code === 'notClaude'
					? 'The line has to start with claude.'
					: e.code === 'unknownOption'
						? `error: unknown option '${e.arg}'`
						: e.code === 'missingValue'
							? `${e.arg} needs a value.`
							: e.code === 'badValue'
								? `${e.arg} doesn’t accept ${e.value}.`
								: '-p needs a prompt.',
			before: 'Claude Code stops before the run starts.',
			mode: 'Permission mode',
			from: { flag: 'from the flag', builtIn: 'the built-in default', settings: 'from settings' },
			interactive: 'Without -p this is an interactive session: you answer the prompts yourself.',
			auto: 'In auto mode a classifier reviews each call; the simulator leaves that out.',
			startup: 'At startup',
			claudeMd: { loads: 'loads', skipped: 'skipped' },
			hooks: { run: 'run, even in a folder you never trusted', skipped: 'skipped' },
			mcpJson: {
				connectsWithoutAsking: 'connect without asking, even in a folder you never trusted',
				asksFirst: 'ask for approval first',
				skipped: 'skipped'
			},
			apiKey: '--bare doesn’t use your subscription login: set ANTHROPIC_API_KEY.',
			calls: 'Claude’s calls',
			status: {
				runs: '✔ runs',
				denied: '✘ denied',
				noPrompt: '✘ denied: nobody can answer the prompt',
				asks: '? asks you',
				removed: '— not available: the tool is removed'
			} as Record<RunStatus, string>,
			why: {
				allowRule: 'an allow rule:',
				readOnly: 'it only reads',
				acceptEdits: 'acceptEdits approves it',
				bypass: 'bypassPermissions approves it',
				denyRule: 'a deny rule:',
				dontAsk: 'dontAsk denies what would ask',
				prompt: 'no rule approves it'
			} as Record<string, string>,
			stdout: 'stdout',
			exit: 'exit code'
		},
		de: {
			label: 'Die Befehlszeile des Jobs (läuft in sleeper/)',
			reset: 'Zurücksetzen',
			error: (e: FlagError) =>
				e.code === 'notClaude'
					? 'Die Zeile muss mit claude beginnen.'
					: e.code === 'unknownOption'
						? `error: unknown option '${e.arg}'`
						: e.code === 'missingValue'
							? `${e.arg} braucht einen Wert.`
							: e.code === 'badValue'
								? `${e.arg} akzeptiert ${e.value} nicht.`
								: '-p braucht einen Prompt.',
			before: 'Claude Code bricht ab, bevor der Lauf beginnt.',
			mode: 'Berechtigungsmodus',
			from: {
				flag: 'aus dem Flag',
				builtIn: 'der eingebaute Standard',
				settings: 'aus den Einstellungen'
			},
			interactive:
				'Ohne -p ist das eine interaktive Sitzung: Du beantwortest die Rückfragen selbst.',
			auto: 'Im Auto-Modus prüft ein Klassifikator jeden Aufruf; das simuliert die App nicht.',
			startup: 'Beim Start',
			claudeMd: { loads: 'lädt', skipped: 'übersprungen' },
			hooks: {
				run: 'laufen, auch in einem Ordner, dem du nie vertraut hast',
				skipped: 'übersprungen'
			},
			mcpJson: {
				connectsWithoutAsking:
					'verbinden sich ohne Rückfrage, auch in einem Ordner, dem du nie vertraut hast',
				asksFirst: 'fragen zuerst nach Freigabe',
				skipped: 'übersprungen'
			},
			apiKey: '--bare nutzt dein Abo-Login nicht: Setz ANTHROPIC_API_KEY.',
			calls: 'Claudes Aufrufe',
			status: {
				runs: '✔ läuft',
				denied: '✘ abgelehnt',
				noPrompt: '✘ abgelehnt: niemand kann die Rückfrage beantworten',
				asks: '? fragt dich',
				removed: '— nicht verfügbar: das Tool ist entfernt'
			} as Record<RunStatus, string>,
			why: {
				allowRule: 'eine allow-Regel:',
				readOnly: 'er liest nur',
				acceptEdits: 'acceptEdits erlaubt ihn',
				bypass: 'bypassPermissions erlaubt ihn',
				denyRule: 'eine deny-Regel:',
				dontAsk: 'dontAsk lehnt ab, was fragen würde',
				prompt: 'keine Regel erlaubt ihn'
			} as Record<string, string>,
			stdout: 'stdout',
			exit: 'Exit-Code'
		}
	};
	const s = $derived(L[lang]);

	let command = $state(initialCommand);
	const r = $derived(play(command));
	const out = $derived(
		r.stdout === undefined
			? ''
			: typeof r.stdout === 'string'
				? r.stdout
				: Array.isArray(r.stdout)
					? r.stdout.map((l) => JSON.stringify(l)).join('\n')
					: JSON.stringify(r.stdout, null, 2)
	);
	const callText = (c: Parameters<typeof toolInput>[0]) => {
		const input = toolInput(c);
		const v = input.command ?? input.file_path ?? input.url ?? '';
		return `${c.tool}(${String(v).replace('/home/you/sleeper/', '')})`;
	};
	const fromText = $derived(
		r.modeFrom === 'flag'
			? s.from.flag
			: r.modeFrom === 'builtIn'
				? s.from.builtIn
				: `${s.from.settings} (${r.modeFrom})`
	);
</script>

<div class="lesson">
	<label for="hl-cmd">{s.label}</label>
	<textarea id="hl-cmd" bind:value={command} spellcheck="false" rows="4"></textarea>
	<div class="row">
		<Button onclick={() => (command = initialCommand)} disabled={command === initialCommand}>
			{s.reset}
		</Button>
	</div>

	{#if r.errors.length}
		<div class="card bad">
			{#each r.errors as e, i (i)}<p><code>{s.error(e)}</code></p>{/each}
			<p class="meta">{s.before}</p>
		</div>
	{:else}
		<div class="grid">
			<div>
				<h3>{s.mode}</h3>
				<p><code>{r.mode}</code> <span class="meta">{fromText}</span></p>
				{#if !r.flags.print}<p class="meta">{s.interactive}</p>{/if}
				{#if r.startup}
					<h3>{s.startup}</h3>
					<ul>
						<li><code>CLAUDE.md</code>: {s.claudeMd[r.startup.claudeMd]}</li>
						<li>hooks: {s.hooks[r.startup.hooks]}</li>
						<li><code>.mcp.json</code>: {s.mcpJson[r.startup.mcpJson]}</li>
					</ul>
					{#if r.startup.needsApiKey}<p class="warn">{s.apiKey}</p>{/if}
				{/if}
			</div>
			<div>
				<h3>{s.calls}</h3>
				{#if r.mode === 'auto'}
					<p class="meta">{s.auto}</p>
				{:else}
					{#each r.results as x, i (i)}
						<article
							class="card {x.status === 'runs' ? 'good' : x.status === 'asks' ? 'ask' : 'bad'}"
						>
							<p><code>{callText(x.call)}</code></p>
							<p class="status">{s.status[x.status]}</p>
							{#if x.outcome && s.why[x.outcome.reason]}
								<p class="meta">
									{s.why[x.outcome.reason]}
									{#if x.outcome.rule}<code>{x.outcome.rule.text}</code>{/if}
								</p>
							{/if}
						</article>
					{/each}
				{/if}
			</div>
		</div>
		{#if out}
			<h3>{s.stdout} <span class="meta">({s.exit} {r.exitCode})</span></h3>
			<pre class="out">{out}</pre>
		{/if}
	{/if}
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	label {
		display: block;
		font-weight: 600;
		font-size: 0.95rem;
		margin: 0 0 0.4rem;
	}
	textarea,
	.out {
		hyphens: manual;
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.8rem;
		line-height: 1.45;
		padding: 0.6rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-2);
		color: var(--ink);
	}
	textarea {
		resize: vertical;
	}
	.out {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.row {
		margin: 0.4rem 0 0.8rem;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem;
		align-items: start;
	}
	@media (max-width: 900px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	h3 {
		margin: 0.8rem 0 0.4rem;
		font-size: 1rem;
	}
	.grid h3:first-child {
		margin-top: 0;
	}
	ul {
		margin: 0;
		padding-left: 1.2rem;
		font-size: 0.9rem;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.lesson p {
		margin: 0.2rem 0;
		font-size: 0.9rem;
	}
	.lesson .meta {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
	.lesson .warn {
		color: var(--critical);
		font-size: 0.88rem;
	}
	.card {
		--c: var(--border);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.5rem 0.8rem;
		margin-bottom: 0.5rem;
	}
	.card.good {
		--c: var(--good);
	}
	.card.ask {
		--c: var(--series-2);
	}
	.card.bad {
		--c: var(--critical);
	}
	.lesson .status {
		font-weight: 600;
	}
</style>
