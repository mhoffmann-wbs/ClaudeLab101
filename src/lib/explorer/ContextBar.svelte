<!--
	The context window at the step shown: one stacked bar per part (sim/context), scaled to the
	auto-compact window, with the line where compaction runs, and a legend with each part's tokens.
-->
<script lang="ts">
	import type { Lang } from '#lib/i18n/langs.ts';
	import type { CompactWindow, Part, Usage } from '#lib/sim/context/budget.ts';
	import { num } from './captions.ts';
	import { fill, text } from './text.ts';

	let { context, window, lang }: { context: Usage; window: CompactWindow; lang: Lang } = $props();
	const L = $derived(text[lang].context);

	const colors: Record<Part, string> = {
		system: 'var(--series-1)',
		memory: 'var(--series-3)',
		tools: 'var(--series-7)',
		prompt: 'var(--series-4)',
		response: 'var(--series-6)',
		toolCall: 'var(--series-5)',
		toolResult: 'var(--series-2)',
		hook: 'var(--muted)',
		skill: 'var(--series-8)',
		summary: 'var(--series-8)'
	};
	const order = Object.keys(colors) as Part[];

	const k = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}K` : num(lang, n));
	const pct = (n: number) => `${Math.min(100, (100 * n) / window.window)}%`;
	const parts = $derived(
		order.filter((p) => (context.byPart[p] ?? 0) > 0).map((p) => [p, context.byPart[p]!] as const)
	);
	const used = $derived(fill(L.used, { used: k(context.total), window: k(window.window) }));
</script>

<div class="ctx">
	<div class="bar" role="img" aria-label={used}>
		{#each parts as [part, tokens] (part)}
			<span style="width: {pct(tokens)}; background: {colors[part]}"></span>
		{/each}
		<i class="trigger" style="left: {pct(window.triggerAt)}"></i>
	</div>
	<p class="used">
		<strong>{used}</strong>
		<span class="mark">
			▏{fill(L.trigger, { trigger: k(window.triggerAt) })} · {L.source[window.source]}
		</span>
	</p>
	<ul class="legend">
		{#each parts as [part, tokens] (part)}
			<li>
				<span class="dot" style="background: {colors[part]}"></span>{L.parts[part]}: {k(tokens)}
			</li>
		{/each}
	</ul>
</div>

<style>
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
		gap: 0.25rem 0.75rem;
		font-size: 0.9rem;
		margin: 0.3rem 0 0.4rem;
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
	}
</style>
