<!--
	Decorative illustration for a chapter tile on the start page (vocabulary in art.css). For now every
	chapter shows the same story in its own colour: a terminal where a prompt is typed and Claude's
	tool calls appear one by one (ArtPhases: plays while the tile is hovered or focused; at rest it
	shows the finished picture). Per-chapter stories come in Phase 8 (PLAN.md).
-->
<script lang="ts">
	import { ART_H, ART_W, range, tr } from './art.ts';
	import { ArtPhases } from './artPhases.svelte.ts';
	import { chapters } from '#lib/modules/chapters.ts';

	let { chapter }: { chapter: string } = $props();

	const n = $derived(chapters.find((c) => c.id === chapter)?.number ?? 0);
	// The prompt line, then three tool calls of different lengths.
	const LINES = [70, 112, 88, 128];
	const art = new ArtPhases(() => LINES.length + 1);
	const p = $derived(art.phase);
</script>

<svg
	class="art c{(n % 8) + 1}"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="ink" x="30" y="10" width="180" height="100" rx="6" />
	<path class="axis" d="M30,26H210" />
	{#each range(3) as i (i)}
		<circle class="soft" cx={40 + i * 9} cy="18" r="3" />
	{/each}
	{#each LINES as w, i (i)}
		{@const on = p > i}
		<g class="t" style:opacity={on ? 1 : 0} style:transform={tr(on ? 0 : -8)}>
			{#if i === 0}
				<path class="line" d="M40,40l5,3l-5,3" />
				<rect class="fill" x="52" y="40" width={w} height="6" rx="3" />
			{:else}
				<circle class="dot" cx="44" cy={43 + i * 16} r="3" />
				<rect class="soft" x="52" y={40 + i * 16} width={w} height="6" rx="3" />
			{/if}
		</g>
	{/each}
</svg>
