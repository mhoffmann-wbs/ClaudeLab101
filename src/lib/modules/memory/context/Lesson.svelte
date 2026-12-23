<!--
	The context window of one session: play it step by step, set the auto-compact window, run /compact.
	A bar shows what fills the window and where the automatic pass runs; the list shows each step, the
	compactions and what they summarized away. Every number comes from sim/context (via play.ts).
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import Slider from '#lib/ui/Slider.svelte';
	import { compactWindow, parseWindow, usage, type Part } from '#lib/sim/context/budget.ts';
	import { model, steps } from './examples.ts';
	import { play } from './play.ts';

	const uid = $props.id();
	const lang = $derived(currentLang());

	const L = {
		en: {
			step: 'Play the session up to step',
			autocompact: '/autocompact (empty = auto)',
			invalid: 'Not a window size: use 100K or more, such as 200k, 500k or 1m.',
			compact: 'Run /compact here',
			reset: 'Reset',
			window:
				'Model {model} · auto-compact window {window} ({source}) · compaction at about {trigger}',
			source: { auto: 'auto', perModel: '/autocompact' } as Record<string, string>,
			inUse: '{used} of {window} in use',
			marker: 'compaction',
			list: 'Steps',
			auto: 'Automatic compaction: {before} → summary',
			manual: '/compact: {before} → summary',
			summarized: 'summarized away',
			startup: 'reloads after compaction',
			part: {
				system: 'System',
				memory: 'Memory files',
				tools: 'Skills and tools',
				prompt: 'Your prompts',
				response: 'Claude’s text',
				toolCall: 'Tool calls',
				toolResult: 'Tool results',
				summary: 'Summary',
				hook: 'Hooks',
				skill: 'Skills invoked'
			} satisfies Record<Part, string>
		},
		de: {
			step: 'Sitzung abspielen bis Schritt',
			autocompact: '/autocompact (leer = auto)',
			invalid: 'Keine Fenstergröße: nimm 100K oder mehr, etwa 200k, 500k oder 1m.',
			compact: 'Hier /compact ausführen',
			reset: 'Zurücksetzen',
			window:
				'Modell {model} · Auto-Compact-Fenster {window} ({source}) · Komprimierung bei etwa {trigger}',
			source: { auto: 'auto', perModel: '/autocompact' } as Record<string, string>,
			inUse: '{used} von {window} belegt',
			marker: 'Komprimierung',
			list: 'Schritte',
			auto: 'Automatische Komprimierung: {before} → Zusammenfassung',
			manual: '/compact: {before} → Zusammenfassung',
			summarized: 'zusammengefasst',
			startup: 'lädt nach dem Komprimieren neu',
			part: {
				system: 'System',
				memory: 'Speicherdateien',
				tools: 'Skills und Tools',
				prompt: 'Deine Prompts',
				response: 'Claudes Text',
				toolCall: 'Tool-Aufrufe',
				toolResult: 'Tool-Ergebnisse',
				summary: 'Zusammenfassung',
				hook: 'Hooks',
				skill: 'Aufgerufene Skills'
			} satisfies Record<Part, string>
		}
	};
	const s = $derived(L[lang]);

	const colors: Record<Part, string> = {
		system: 'var(--series-1)',
		memory: 'var(--series-3)',
		tools: 'var(--series-7)',
		prompt: 'var(--series-4)',
		response: 'var(--series-6)',
		toolCall: 'var(--series-5)',
		toolResult: 'var(--series-2)',
		summary: 'var(--series-8)',
		hook: 'var(--muted)',
		skill: 'var(--muted)'
	};

	const start = steps.length - 1; // just before the answer: the window near its mark
	let upto = $state(start);
	let autocompact = $state('');
	let manual = $state<number[]>([]);

	const parsed = $derived(autocompact.trim() ? parseWindow(autocompact) : undefined);
	const invalid = $derived(autocompact.trim() !== '' && parsed === undefined);
	const win = $derived(compactWindow({ model, perModel: parsed }));
	const played = $derived(play(steps, upto, win, new Set(manual)));
	const byPart = $derived(usage(played.items).byPart);
	const inContext = $derived(new Set(played.items.map((i) => i.label)));

	const k = (n: number) =>
		n >= 1_000_000
			? `${+(n / 1e6).toFixed(2)}M`
			: n >= 10_000
				? `${Math.round(n / 1000)}K`
				: n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
	const pct = (n: number) => `${(100 * n) / win.window}%`;
	const fill = (template: string, values: Record<string, string>) =>
		template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');

	/** The list: every step played so far, with the compactions where they happened. */
	const rows = $derived(
		steps.slice(0, upto).flatMap((step, i) => {
			const before = played.compactions.filter((c) => c.kind === 'auto' && c.at === i);
			const after = played.compactions.filter((c) => c.kind === 'manual' && c.at === i);
			return [
				...before.map((c) => ({ compaction: c })),
				{ step },
				...after.map((c) => ({ compaction: c }))
			];
		})
	);

	function compactHere() {
		if (upto > 0 && !manual.includes(upto - 1)) manual = [...manual, upto - 1];
	}
</script>

<div class="lesson">
	<div class="controls">
		<Slider
			label={s.step}
			bind:value={upto}
			min={0}
			max={steps.length}
			format={(v) => `${v} / ${steps.length}`}
		/>
		<div class="ac">
			<label for="{uid}-ac">{s.autocompact}</label>
			<input
				id="{uid}-ac"
				type="text"
				bind:value={autocompact}
				placeholder="auto"
				spellcheck="false"
			/>
		</div>
	</div>
	{#if invalid}<p class="warn" role="status">{s.invalid}</p>{/if}
	<div class="buttons">
		<button type="button" onclick={compactHere} disabled={upto === 0}>{s.compact}</button>
		<button
			type="button"
			onclick={() => {
				manual = [];
				autocompact = '';
				upto = start;
			}}
		>
			{s.reset}
		</button>
	</div>

	<p class="info">
		{fill(s.window, {
			model,
			window: k(win.window),
			source: s.source[win.source] ?? win.source,
			trigger: k(win.triggerAt)
		})}
	</p>

	<div
		class="bar"
		role="img"
		aria-label={fill(s.inUse, { used: k(played.total), window: k(win.window) })}
	>
		{#each Object.entries(byPart) as [part, tokens] (part)}
			<span style="width: {pct(tokens)}; background: {colors[part as Part]}"></span>
		{/each}
		<i class="trigger" style="left: {pct(win.triggerAt)}"></i>
	</div>
	<p class="used">
		<strong>{fill(s.inUse, { used: k(played.total), window: k(win.window) })}</strong>
		<span class="mark">▏{s.marker} ≈ {k(win.triggerAt)}</span>
	</p>
	<ul class="legend">
		{#each Object.entries(byPart) as [part, tokens] (part)}
			<li>
				<span class="dot" style="background: {colors[part as Part]}"></span>
				{s.part[part as Part]}: {k(tokens)}
			</li>
		{/each}
	</ul>

	<h3>{s.list}</h3>
	<ol class="steps">
		{#each rows as row, i (i)}
			{#if 'compaction' in row && row.compaction}
				<li class="compaction">
					{fill(row.compaction.kind === 'auto' ? s.auto : s.manual, {
						before: k(row.compaction.tokensBefore)
					})}
				</li>
			{:else if 'step' in row && row.step}
				{@const gone = !inContext.has(row.step.id)}
				<li class:gone>
					<span class="dot" style="background: {colors[row.step.part]}"></span>
					<span class="label">{row.step.label[lang]}</span>
					<span class="tokens">{k(row.step.tokens)}</span>
					{#if gone}<em>{s.summarized}</em>{:else if row.step.startup}<em class="keep">
							{s.startup}
						</em>{/if}
				</li>
			{/if}
		{/each}
	</ol>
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
		grid-template-columns: 2fr 1fr;
		gap: 1rem;
		align-items: end;
	}
	@media (max-width: 600px) {
		.controls {
			grid-template-columns: 1fr;
		}
	}
	.ac {
		display: grid;
		gap: 0.15rem;
	}
	.ac label {
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	.ac input {
		font-family: var(--mono);
		font-size: 0.9rem;
		padding: 0.35rem 0.55rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
	}
	.warn {
		font-size: 0.9rem !important;
		color: var(--ink-2);
		margin: 0.35rem 0 0 !important;
	}
	.buttons {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.75rem;
		flex-wrap: wrap;
	}
	.buttons button {
		font: inherit;
		font-size: 0.88rem;
		padding: 0.25rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		color: var(--ink);
		cursor: pointer;
	}
	.buttons button:disabled {
		cursor: default;
		color: var(--muted);
	}
	.info {
		font-size: 0.9rem !important;
		color: var(--ink-2);
		margin: 0.9rem 0 0.4rem !important;
	}
	.bar {
		position: relative;
		display: flex;
		height: 1.4rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.bar span {
		height: 100%;
	}
	.trigger {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--ink);
	}
	.used {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem;
		font-size: 0.9rem !important;
		margin: 0.3rem 0 0.4rem !important;
	}
	.mark {
		color: var(--ink-2);
	}
	.legend {
		list-style: none;
		margin: 0;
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
		flex: none;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.2rem;
		font-size: 0.9rem;
	}
	.steps li {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		flex-wrap: wrap;
		padding: 0.15rem 0;
		border-bottom: 1px solid var(--border);
	}
	.steps .label {
		flex: 1;
	}
	.steps .tokens {
		font-variant-numeric: tabular-nums;
	}
	.steps em {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.steps li.gone .label,
	.steps li.gone .tokens {
		text-decoration: line-through;
		color: var(--muted);
	}
	.steps li.compaction {
		font-weight: 700;
		border-bottom: 2px solid var(--ink);
		padding: 0.3rem 0;
	}
</style>
