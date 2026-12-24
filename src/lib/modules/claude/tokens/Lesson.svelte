<!--
	One session, two prompts, one request per tool round: what each request sends, how much of it the
	prompt cache serves, what it writes, its output and its list price. You pick the account (its cache
	lifetime), what happens between the prompts, and whether caching is off. Every number comes from
	play.ts (sim/cache); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import type { Billing, Miss } from '#lib/sim/cache/cache.ts';
	import { BREAK_MINUTES, betweens, start, turns, type Between, type Setup } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());

	const L = {
		en: {
			account: 'Your account',
			billing: { subscription: 'Claude subscription', apiKey: 'API key' } as Record<
				Billing,
				string
			>,
			between: 'Between the two prompts',
			betweens: {
				nothing: 'nothing',
				break: `${BREAK_MINUTES} min break`,
				model: '/model sonnet',
				effort: '/effort high',
				compact: '/compact'
			} as Record<Between, string>,
			disabled: 'DISABLE_PROMPT_CACHING=1',
			info: (ttl: string, def: boolean) =>
				`Opus 5.6 · cache lifetime ${ttl === '1h' ? '1 hour' : '5 minutes'}${def ? ' (the default for this account)' : ''}`,
			prompt: (n: number) => `Prompt ${n}`,
			request: (n: number) => `Request ${n}`,
			compaction: 'Compaction: Claude writes the summary',
			sent: 'sent',
			read: 'from cache',
			write: 'written to cache',
			uncached: 'full price',
			output: 'output',
			miss: {
				first: 'Nothing cached yet: the whole context is written.',
				expired: `The cache expired during your ${BREAK_MINUTES} minutes away: everything is written again.`,
				model: 'Sonnet has its own cache: everything is written again.',
				effort: 'This model keeps no cache across effort levels: everything is written again.',
				compact:
					'After /compact the system prompt is read from the cache; CLAUDE.md, the summary and your prompt are written.',
				disabled: 'Caching is off: the whole context is processed at the full input price.'
			} as Record<Miss, string>,
			afterBetween: {
				nothing: '',
				break: `☕ ${BREAK_MINUTES} minutes away from the terminal`,
				model: '/model sonnet: the second prompt runs on Sonnet 5.6',
				effort: '/effort high',
				compact: '/compact'
			} as Record<Between, string>,
			totals: 'The session',
			contextEnd: 'Context after the last request',
			inputSent: 'Input tokens sent, all requests together',
			outputAll: 'Output tokens',
			cost: 'At API list prices',
			without: 'without the cache',
			second: 'of which the second prompt',
			legend: 'Each bar is one request: its input and its output, to scale.'
		},
		de: {
			account: 'Dein Konto',
			billing: { subscription: 'Claude-Abo', apiKey: 'API-Schlüssel' } as Record<Billing, string>,
			between: 'Zwischen den beiden Prompts',
			betweens: {
				nothing: 'nichts',
				break: `${BREAK_MINUTES} Min. Pause`,
				model: '/model sonnet',
				effort: '/effort high',
				compact: '/compact'
			} as Record<Between, string>,
			disabled: 'DISABLE_PROMPT_CACHING=1',
			info: (ttl: string, def: boolean) =>
				`Opus 5.6 · Cache-Lebensdauer ${ttl === '1h' ? '1 Stunde' : '5 Minuten'}${def ? ' (Standard für dieses Konto)' : ''}`,
			prompt: (n: number) => `Prompt ${n}`,
			request: (n: number) => `Anfrage ${n}`,
			compaction: 'Komprimierung: Claude schreibt die Zusammenfassung',
			sent: 'gesendet',
			read: 'aus dem Cache',
			write: 'in den Cache geschrieben',
			uncached: 'voller Preis',
			output: 'Ausgabe',
			miss: {
				first: 'Noch nichts im Cache: der ganze Kontext wird geschrieben.',
				expired: `Der Cache ist in deinen ${BREAK_MINUTES} Minuten Pause abgelaufen: alles wird neu geschrieben.`,
				model: 'Sonnet hat einen eigenen Cache: alles wird neu geschrieben.',
				effort:
					'Dieses Modell behält den Cache über Effort-Stufen nicht: alles wird neu geschrieben.',
				compact:
					'Nach /compact kommt der Systemprompt aus dem Cache; CLAUDE.md, die Zusammenfassung und dein Prompt werden geschrieben.',
				disabled: 'Caching ist aus: der ganze Kontext wird zum vollen Eingabepreis verarbeitet.'
			} as Record<Miss, string>,
			afterBetween: {
				nothing: '',
				break: `☕ ${BREAK_MINUTES} Minuten weg vom Terminal`,
				model: '/model sonnet: der zweite Prompt läuft auf Sonnet 5.6',
				effort: '/effort high',
				compact: '/compact'
			} as Record<Between, string>,
			totals: 'Die Sitzung',
			contextEnd: 'Kontext nach der letzten Anfrage',
			inputSent: 'Gesendete Eingabe-Tokens, alle Anfragen zusammen',
			outputAll: 'Ausgabe-Tokens',
			cost: 'Zu API-Listenpreisen',
			without: 'ohne Cache',
			second: 'davon der zweite Prompt',
			legend: 'Jeder Balken ist eine Anfrage: ihre Eingabe und ihre Ausgabe, maßstabsgetreu.'
		}
	};
	const s = $derived(L[lang]);

	let setup = $state<Setup>({ ...start });
	const p = $derived(play(setup));
	const maxBar = $derived(Math.max(...p.requests.map((r) => r.input + r.tokens.output)));

	const locale = $derived(lang === 'de' ? 'de-DE' : 'en-US');
	const num = (n: number) => n.toLocaleString(locale);
	const k = (n: number) =>
		n >= 10_000 ? `${(n / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })}K` : num(n);
	const usd = (n: number) =>
		`$${n.toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`;
	const pct = (n: number) => `${(100 * n) / maxBar}%`;

	type Item = { kind: 'between' } | { kind: 'turn'; turn: number } | { kind: 'req'; i: number };
	/** The list: the requests, each prompt's heading, and what you did between the prompts. */
	const items = $derived(
		p.slots.flatMap((slot, i): Item[] => {
			const out: Item[] = [];
			const firstOfTurn2 =
				slot.turn === 1 && (slot.round < 0 || (slot.round === 0 && setup.between !== 'compact'));
			if (firstOfTurn2 && setup.between !== 'nothing') out.push({ kind: 'between' });
			if (slot.round === 0) out.push({ kind: 'turn', turn: slot.turn });
			out.push({ kind: 'req', i });
			return out;
		})
	);
	const turnLabel = (slot: { turn: number; round: number }) =>
		slot.round < 0
			? s.compaction
			: `${s.request(slot.round + 1)}: ${turns[slot.turn].rounds[slot.round].does[lang]}`;
</script>

<div class="lesson">
	<div class="controls">
		<div class="field">
			<span class="lbl">{s.account}</span>
			<SegmentedControl
				label={s.account}
				bind:value={setup.billing}
				options={(['subscription', 'apiKey'] as Billing[]).map((v) => ({
					value: v,
					label: s.billing[v]
				}))}
			/>
		</div>
		<div class="field">
			<span class="lbl">{s.between}</span>
			<SegmentedControl
				label={s.between}
				bind:value={setup.between}
				options={betweens.map((v) => ({ value: v, label: s.betweens[v] }))}
			/>
		</div>
		<label class="check">
			<input type="checkbox" bind:checked={setup.disabled} />
			<code>{s.disabled}</code>
		</label>
	</div>

	<p class="info">{s.info(p.ttl.ttl, p.ttl.source === 'default')}</p>

	<ul class="legend" aria-label={s.legend}>
		<li><span class="dot read"></span>{s.read}</li>
		<li><span class="dot write"></span>{s.write}</li>
		<li><span class="dot uncached"></span>{s.uncached}</li>
		<li><span class="dot output"></span>{s.output}</li>
	</ul>

	<ol class="requests">
		{#each items as item, n (n)}
			{#if item.kind === 'between'}
				<li class="between">{s.afterBetween[setup.between]}</li>
			{:else if item.kind === 'turn'}
				<li class="turn">{s.prompt(item.turn + 1)}: <q>{turns[item.turn].prompt}</q></li>
			{:else}
				{@const i = item.i}
				{@const r = p.requests[i]}
				{@const slot = p.slots[i]}
				<li class="req" class:compaction={slot.round < 0}>
					<div class="head">
						<span class="what">{turnLabel(slot)}</span>
						<span class="cost">{usd(r.cost)}</span>
					</div>
					<div
						class="bar"
						role="img"
						aria-label="{s.sent} {num(r.input)}: {s.read} {num(r.tokens.read)}, {s.write} {num(
							r.tokens.write
						)}, {s.uncached} {num(r.tokens.uncached)}; {s.output} {num(r.tokens.output)}"
					>
						<span class="read" style="width: {pct(r.tokens.read)}"></span>
						<span class="write" style="width: {pct(r.tokens.write)}"></span>
						<span class="uncached" style="width: {pct(r.tokens.uncached)}"></span>
						<span class="output" style="width: {pct(r.tokens.output)}"></span>
					</div>
					<p class="nums">
						{s.sent}
						{k(r.input)} · {s.read}
						{k(r.tokens.read)} ·
						{#if r.tokens.uncached}{s.uncached} {k(r.tokens.uncached)}{:else}{s.write}
							{k(r.tokens.write)}{/if} · {s.output}
						{k(r.tokens.output)}
					</p>
					{#if r.miss && r.miss !== 'disabled'}
						<p class="miss" class:cold={r.miss !== 'first' && r.miss !== 'compact'}>
							{s.miss[r.miss]}
						</p>
					{:else if r.miss === 'disabled' && i === 1}
						<p class="miss">{s.miss.disabled}</p>
					{/if}
				</li>
			{/if}
		{/each}
	</ol>

	<h3>{s.totals}</h3>
	<dl class="totals">
		<dt>{s.contextEnd}</dt>
		<dd>{k(p.contextAtEnd)}</dd>
		<dt>{s.inputSent}</dt>
		<dd>{k(p.total.input)}</dd>
		<dt>{s.outputAll}</dt>
		<dd>{k(p.total.output)}</dd>
		<dt>{s.cost}</dt>
		<dd>
			<strong>{usd(p.total.cost)}</strong>
			{#if !setup.disabled}<span class="muted">({s.without}: {usd(p.uncachedCost)})</span>{/if}
			<br /><span class="muted">{s.second}: {usd(p.secondCost)}</span>
		</dd>
	</dl>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.controls {
		display: grid;
		gap: 0.75rem;
	}
	.field {
		display: grid;
		gap: 0.25rem;
		justify-items: start;
	}
	.lbl {
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	.check {
		display: flex;
		gap: 0.4rem;
		align-items: center;
		font-size: 0.9rem;
	}
	.lesson .info {
		font-size: 0.9rem;
		color: var(--ink-2);
		margin: 0.9rem 0 0.4rem;
	}
	.legend {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.dot {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 2px;
		margin-right: 0.3rem;
		vertical-align: -0.05rem;
	}
	.read {
		background: var(--series-1);
	}
	.write {
		background: var(--series-2);
	}
	.uncached {
		background: var(--series-4);
	}
	.output {
		background: var(--series-6);
	}
	.requests {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}
	.turn {
		font-weight: 700;
		margin-top: 0.6rem;
		font-size: 0.92rem;
	}
	.turn q {
		font-weight: 400;
		font-family: var(--mono);
		font-size: 0.85rem;
	}
	.between {
		margin-top: 0.6rem;
		padding: 0.3rem 0.5rem;
		border-left: 3px solid var(--ink);
		font-size: 0.9rem;
		font-family: var(--mono);
	}
	.req {
		padding: 0.3rem 0;
		border-bottom: 1px solid var(--border);
	}
	.req.compaction .what {
		font-style: italic;
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.9rem;
	}
	.cost {
		font-variant-numeric: tabular-nums;
	}
	.bar {
		display: flex;
		height: 0.9rem;
		margin: 0.2rem 0;
		background: var(--surface-2);
		border-radius: 4px;
		overflow: hidden;
	}
	.bar span {
		height: 100%;
	}
	.lesson .nums,
	.lesson .miss {
		font-size: 0.82rem;
		color: var(--ink-2);
		margin: 0;
		hyphens: manual;
	}
	.lesson .miss.cold {
		color: var(--ink);
		font-weight: 600;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.totals {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.25rem 1rem;
		font-size: 0.9rem;
		margin: 0;
	}
	.totals dt {
		color: var(--ink-2);
	}
	.totals dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
	.muted {
		color: var(--ink-2);
	}
	@media (max-width: 500px) {
		.totals {
			grid-template-columns: 1fr;
		}
		.totals dd {
			margin-bottom: 0.35rem;
		}
	}
</style>
