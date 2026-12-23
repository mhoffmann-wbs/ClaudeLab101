<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import Tile from '#lib/ui/Tile.svelte';
	import ChapterArt from '#lib/ui/ChapterArt.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { chapters } from '#lib/modules/chapters.ts';
	import { modulesOf } from '#lib/modules/registry.ts';
	import { chapterHref, explorerHref, labHref, missionsHref } from '#lib/paths.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
</script>

<PageMeta
	title={`ClaudeLab101 – ${t(lang, 'site.tagline')}`}
	description={t(lang, 'site.intro')}
	{lang}
/>

<section class="hero">
	<h1>{t(lang, 'site.tagline')}</h1>
	<p>{t(lang, 'site.intro')}</p>
	<div class="practice">
		<a class="panel" href={labHref(lang)}>
			<strong><span aria-hidden="true">⚙</span> {t(lang, 'nav.lab')}</strong>
			<span>{t(lang, 'home.lab')}</span>
		</a>
		<a class="panel" href={explorerHref(lang)}>
			<strong><span aria-hidden="true">▶</span> {t(lang, 'nav.explorer')}</strong>
			<span>{t(lang, 'home.explorer')}</span>
		</a>
		<a class="panel" href={missionsHref(lang)}>
			<strong><span aria-hidden="true">◎</span> {t(lang, 'nav.missions')}</strong>
			<span>{t(lang, 'home.missions')}</span>
		</a>
	</div>
</section>

<ol class="tile-grid">
	{#each chapters as c (c.id)}
		{@const n = modulesOf(c.id).length}
		<li>
			<Tile href={chapterHref(lang, c.id)}>
				{#snippet art()}<ChapterArt chapter={c.id} />{/snippet}
				<span class="num">{c.number}</span>
				<h2>{c.title[lang]}</h2>
				<p>{c.summary[lang]}</p>
				{#snippet meta()}
					{n === 0
						? t(lang, 'chapter.comingSoon')
						: n === 1
							? t(lang, 'chapter.countOne')
							: t(lang, 'chapter.count', { n })}
				{/snippet}
			</Tile>
		</li>
	{/each}
</ol>

<style>
	.hero {
		max-width: var(--content-width);
		margin-bottom: 2.5rem;
	}
	.hero h1 {
		font-size: clamp(1.8rem, 4vw, 2.6rem);
		margin: 0.5rem 0 0.75rem;
	}
	.hero p {
		font-size: 1.15rem;
		color: var(--ink-2);
		margin: 0;
	}
	.practice {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 0.75rem;
		margin-top: 1.5rem;
	}
	.practice a {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.8rem 1rem;
		color: inherit;
		text-decoration: none;
	}
	.practice a:hover {
		border-color: var(--accent);
	}
	.practice strong {
		color: var(--accent);
	}
	.practice span {
		color: var(--ink-2);
		font-size: 0.95rem;
	}
	.num {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	h2 {
		font-size: 1.2rem;
		margin: 0.25rem 0 0.5rem;
	}
</style>
