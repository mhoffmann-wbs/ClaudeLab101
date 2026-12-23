<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import Tile from '#lib/ui/Tile.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { moduleHref } from '#lib/paths.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
</script>

<PageMeta
	title={`${data.chapter.title[lang]} – ClaudeLab101`}
	description={data.chapter.summary[lang]}
	{lang}
/>

<div class="wrap">
	<header>
		<p class="eyebrow">{t(lang, 'chapter.label', { n: data.chapter.number })}</p>
		<h1>{data.chapter.title[lang]}</h1>
		<p class="lead">{data.chapter.summary[lang]}</p>
	</header>

	{#if data.modules.length}
		<ol class="tile-grid">
			{#each data.modules as m (m.slug)}
				<li>
					<Tile href={moduleHref(lang, m.chapter, m.slug)}>
						{#snippet art()}{#if m.Art}<m.Art />{/if}{/snippet}
						<h2>{m.title[lang]}</h2>
						<p>{m.summary[lang]}</p>
					</Tile>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="soon panel">{t(lang, 'chapter.comingSoon')}</p>
	{/if}
</div>

<style>
	header {
		max-width: var(--content-width);
	}
	.eyebrow {
		color: var(--accent);
		font-weight: 700;
		font-size: 0.85rem;
		margin: 0;
	}
	h1 {
		margin: 0.25rem 0 0.5rem;
	}
	.lead {
		font-size: 1.1rem;
		color: var(--ink-2);
	}
	.tile-grid {
		margin-top: 2rem;
	}
	h2 {
		font-size: 1.1rem;
		margin: 0 0 0.4rem;
	}
	.soon {
		color: var(--muted);
	}
</style>
