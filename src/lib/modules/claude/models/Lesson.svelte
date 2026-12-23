<!--
	How you start Claude Code (account, the model setting, --model, /model, --effort, 1M context off)
	against what the session gets: the model and the source that chose it, its context window and
	where it compacts, its effort levels and level, and whether thinking can be turned off. Then the
	docs' guidance on which alias fits which job. Every outcome comes from play.ts (sim/models,
	sim/context); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { Account, ModelSource } from '#lib/sim/models/models.ts';
	import { LEVELS } from '#lib/sim/models/models.ts';
	import Button from '#lib/ui/Button.svelte';
	import { accounts, start, whenToUse, type Setup } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const num = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
	const tokens = (n: number) =>
		n >= 1_000_000 ? `${num(n / 1_000_000)}M` : `${num(Math.round(n / 1000))}K`;
	const L = {
		en: {
			how: 'How you start',
			account: 'Your account',
			accounts: {
				subscription: 'Pro, Max, Ultra, Team or the API',
				enterprise: 'Enterprise',
				ciToken: 'A claude setup-token on a CI runner'
			} as Record<Account, string>,
			setting: '"model" in .claude/settings.json',
			flag: 'claude --model',
			slash: '/model during the session',
			effort: 'claude --effort',
			none: 'not set',
			disable1M: 'CLAUDE_CODE_DISABLE_1M_CONTEXT=1',
			reset: 'Reset',
			session: 'Your session',
			runsOn: 'Runs on',
			from: {
				slash: 'from /model, which beats everything else',
				flag: 'from --model',
				env: 'from ANTHROPIC_MODEL',
				setting: 'from the model setting',
				defaultEnv: 'from ANTHROPIC_DEFAULT_MODEL',
				account: 'your account’s default: nothing else sets a model'
			} as Record<ModelSource, string>,
			plan: 'In plan mode',
			suffixIgnored: '[1m] changes nothing: this model has a 1M window anyway.',
			unknown:
				'Not a model name or alias this lesson knows. Claude Code doesn’t check it up front: the session starts and the first request fails.',
			window: 'Context window',
			compacts: (n: number) => `compacts at about ${tokens(n)}`,
			effortHead: 'Effort',
			noEffort: 'This model takes no effort level.',
			effortFrom: {
				model: 'the model’s default',
				flag: 'from --effort'
			} as Record<string, string>,
			lowered: (asked: string) => `You asked for ${asked}; this model doesn’t have it.`,
			thinking: 'Thinking',
			thinkingOff: 'can be turned off (Option+T / Alt+T)',
			thinkingOn: 'can’t be turned off: lower the effort instead',
			which: 'When to use which',
			alias: 'Alias',
			docsSay: 'The docs say',
			job: 'In sleeper'
		},
		de: {
			how: 'Wie du startest',
			account: 'Dein Konto',
			accounts: {
				subscription: 'Pro, Max, Ultra, Team oder die API',
				enterprise: 'Enterprise',
				ciToken: 'Ein claude setup-token auf einem CI-Runner'
			} as Record<Account, string>,
			setting: '"model" in .claude/settings.json',
			flag: 'claude --model',
			slash: '/model während der Sitzung',
			effort: 'claude --effort',
			none: 'nicht gesetzt',
			disable1M: 'CLAUDE_CODE_DISABLE_1M_CONTEXT=1',
			reset: 'Zurücksetzen',
			session: 'Deine Sitzung',
			runsOn: 'Läuft auf',
			from: {
				slash: 'aus /model, das alles andere schlägt',
				flag: 'aus --model',
				env: 'aus ANTHROPIC_MODEL',
				setting: 'aus der Einstellung model',
				defaultEnv: 'aus ANTHROPIC_DEFAULT_MODEL',
				account: 'der Standard deines Kontos: Nichts anderes legt ein Modell fest'
			} as Record<ModelSource, string>,
			plan: 'Im Plan-Modus',
			suffixIgnored: '[1m] ändert nichts: Dieses Modell hat ohnehin ein 1M-Fenster.',
			unknown:
				'Kein Modellname und kein Alias, den diese Lektion kennt. Claude Code prüft ihn nicht vorab: Die Sitzung startet, und die erste Anfrage schlägt fehl.',
			window: 'Kontextfenster',
			compacts: (n: number) => `kompaktiert bei etwa ${tokens(n)}`,
			effortHead: 'Effort',
			noEffort: 'Dieses Modell nimmt keinen Effort-Level.',
			effortFrom: {
				model: 'Standard des Modells',
				flag: 'aus --effort'
			} as Record<string, string>,
			lowered: (asked: string) => `Du hast ${asked} verlangt; dieses Modell hat das nicht.`,
			thinking: 'Denken',
			thinkingOff: 'lässt sich abschalten (Option+T / Alt+T)',
			thinkingOn: 'lässt sich nicht abschalten: Senke stattdessen den Effort',
			which: 'Wann du welches nimmst',
			alias: 'Alias',
			docsSay: 'Die Doku sagt',
			job: 'In sleeper'
		}
	};
	const s = $derived(L[lang]);

	let setup = $state<Setup>({ ...start });
	const p = $derived(play(setup));
	const changed = $derived(JSON.stringify(setup) !== JSON.stringify(start));
</script>

<div class="lesson">
	<fieldset class="how">
		<legend>{s.how}</legend>
		<label class="field">
			<span>{s.account}</span>
			<select bind:value={setup.account}>
				{#each accounts as a (a)}<option value={a}>{s.accounts[a]}</option>{/each}
			</select>
		</label>
		<label class="field">
			<span><code>{s.setting}</code></span>
			<input type="text" bind:value={setup.setting} spellcheck="false" placeholder="opus" />
		</label>
		<label class="field">
			<span><code>{s.flag}</code></span>
			<input type="text" bind:value={setup.flag} spellcheck="false" placeholder="sonnet" />
		</label>
		<label class="field">
			<span><code>{s.slash}</code></span>
			<input type="text" bind:value={setup.slash} spellcheck="false" placeholder="haiku" />
		</label>
		<label class="field">
			<span><code>{s.effort}</code></span>
			<select bind:value={setup.effort}>
				<option value="">{s.none}</option>
				{#each LEVELS as l (l)}<option value={l}>{l}</option>{/each}
			</select>
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={setup.disable1M} />
			<code>{s.disable1M}</code>
		</label>
		<div><Button onclick={() => (setup = { ...start })} disabled={!changed}>{s.reset}</Button></div>
	</fieldset>

	<section class="session" aria-live="polite">
		<p class="head">{s.session}</p>
		<dl>
			<dt>{s.runsOn}</dt>
			<dd>
				<code class="model">{p.model}</code>
				<span class="note">{s.from[p.run.from]}</span>
				{#if p.run.planModel}
					<span class="note">{s.plan}: <code>{p.run.planModel}</code></span>
				{/if}
				{#if p.run.suffixIgnored}<span class="note">{s.suffixIgnored}</span>{/if}
				{#if p.unknown}<span class="warn">{s.unknown}</span>{/if}
			</dd>
			<dt>{s.window}</dt>
			<dd>
				<strong>{tokens(p.window)}</strong>
				<span class="note">{s.compacts(p.compact.triggerAt)}</span>
			</dd>
			<dt>{s.effortHead}</dt>
			<dd>
				{#if p.levels.length}
					<ul class="levels">
						{#each LEVELS as l (l)}
							<li
								class:on={p.effort.level === l}
								class:missing={!p.levels.includes(l)}
								aria-current={p.effort.level === l ? 'true' : undefined}
							>
								{l}
							</li>
						{/each}
					</ul>
					<span class="note">{s.effortFrom[p.effort.from!]}</span>
					{#if p.effort.asked}<span class="note">{s.lowered(p.effort.asked)}</span>{/if}
				{:else}
					<span class="note">{s.noEffort}</span>
				{/if}
			</dd>
			<dt>{s.thinking}</dt>
			<dd><span class="note">{p.thinkingOff ? s.thinkingOff : s.thinkingOn}</span></dd>
		</dl>
	</section>
</div>

<table class="which">
	<caption>{s.which}</caption>
	<thead>
		<tr>
			<th scope="col">{s.alias}</th><th scope="col">{s.docsSay}</th><th scope="col">{s.job}</th>
		</tr>
	</thead>
	<tbody>
		{#each whenToUse as w (w.alias)}
			<tr>
				<th scope="row"><code>{w.alias}</code></th>
				<td>{lang === 'de' ? w.de : w.en}</td>
				<td>{lang === 'de' ? w.jobDe : w.jobEn}</td>
			</tr>
		{/each}
	</tbody>
</table>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem;
		margin: 1.5rem 0 1rem;
		align-items: start;
	}
	@media (max-width: 900px) {
		.lesson {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	fieldset {
		border: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.6rem;
	}
	legend,
	.head {
		font-weight: 600;
		font-size: 0.95rem;
		padding: 0;
		margin: 0 0 0.4rem;
	}
	.field {
		display: grid;
		gap: 0.2rem;
		font-size: 0.88rem;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		font-size: 0.88rem;
	}
	input[type='text'],
	select {
		font: inherit;
		font-size: 0.88rem;
		padding: 0.3rem 0.45rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		color: var(--ink);
		max-width: 100%;
	}
	input[type='text'] {
		font-family: var(--mono);
	}
	.session {
		min-width: 0;
	}
	dl {
		margin: 0;
		display: grid;
		gap: 0.3rem 0;
	}
	dt {
		font-weight: 600;
		font-size: 0.85rem;
		color: var(--ink-2);
		margin-top: 0.5rem;
	}
	dd {
		margin: 0;
		display: grid;
		gap: 0.2rem;
		justify-items: start;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.model {
		font-size: 1rem;
		font-weight: 600;
	}
	.lesson .note {
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.warn {
		font-size: 0.85rem;
		color: var(--critical);
	}
	.levels {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.levels li {
		font-family: var(--mono);
		font-size: 0.78rem;
		padding: 0.15rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: 999px;
	}
	.levels li.on {
		border-color: var(--good);
		color: var(--good);
		font-weight: 600;
	}
	.levels li.missing {
		color: var(--ink-2);
		text-decoration: line-through;
	}
	.which {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.88rem;
		margin: 0 0 1.5rem;
	}
	.which caption {
		text-align: left;
		font-weight: 600;
		font-size: 0.95rem;
		margin-bottom: 0.4rem;
	}
	.which th,
	.which td {
		text-align: left;
		vertical-align: top;
		padding: 0.35rem 0.5rem;
		border-bottom: 1px solid var(--border);
	}
	.which th:first-child,
	.which th:first-child code {
		white-space: nowrap;
		overflow-wrap: normal;
		hyphens: none;
	}
	.which thead th {
		color: var(--ink-2);
		font-weight: 600;
	}
</style>
