<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import Tile from '#lib/ui/Tile.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { missionsOf } from '#lib/missions/index.ts';
	import { missionHref, moduleHref } from '#lib/paths.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const chapterMissions = $derived(missionsOf(data.chapter.id));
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

	{#if chapterMissions.length}
		<section class="missions">
			<h2>{t(lang, 'missions.forChapter')}</h2>
			<ul>
				{#each chapterMissions as m (m.id)}
					<li>
						<a class="panel" href={missionHref(lang, m.id)}>
							<strong><span aria-hidden="true">◎</span> {m.title[lang]}</strong>
							<span>{t(lang, 'missions.goalCount', { n: m.goals.length })}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	.missions {
		margin-top: 2.5rem;
	}
	.missions h2 {
		font-size: 1.15rem;
		margin: 0 0 0.75rem;
	}
	.missions ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 0.75rem;
	}
	.missions a {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		height: 100%;
		padding: 0.75rem 0.9rem;
		color: inherit;
		text-decoration: none;
	}
	.missions a:hover {
		border-color: var(--accent);
	}
	.missions strong {
		color: var(--accent);
	}
	.missions span {
		color: var(--ink-2);
		font-size: 0.9rem;
	}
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
