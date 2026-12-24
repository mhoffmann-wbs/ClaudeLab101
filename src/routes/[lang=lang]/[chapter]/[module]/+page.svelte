<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import DocsBox from '#lib/ui/DocsBox.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { chapterHref, explorerHref, labHref, moduleHref } from '#lib/paths.ts';
	import { presetById as explorerPresetById } from '#lib/explorer/presets.ts';
	import { presetById } from '#lib/lab/presets.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const Content = $derived(data.Content);
	const labPreset = $derived(presetById(data.meta.lab?.preset));
	const explorerPreset = $derived(explorerPresetById(data.meta.explorer?.preset));
</script>

<PageMeta
	title={`${data.meta.title[lang]} – ClaudeLab101`}
	description={data.meta.summary[lang]}
	{lang}
/>

<article>
	<a class="eyebrow" href={chapterHref(lang, data.chapter.id)}>
		{data.chapter.number} · {data.chapter.title[lang]}
	</a>
	<h1>{data.meta.title[lang]}</h1>

	<h2 class="visually-hidden">{t(lang, 'module.content')}</h2>
	<div class="content">
		<Content />
	</div>

	<DocsBox docs={data.meta.docs} />

	{#if data.meta.lab}
		<a class="panel lab" href={labHref(lang, labPreset?.id)}>
			<strong>{t(lang, 'module.lab')}</strong>
			<span>
				{labPreset
					? t(lang, 'module.labPreset', { preset: labPreset.title[lang] })
					: t(lang, 'module.labReference')}
			</span>
		</a>
	{/if}

	{#if data.meta.explorer}
		<a class="panel lab" href={explorerHref(lang, explorerPreset?.id)}>
			<strong>{t(lang, 'module.explorer')}</strong>
			<span>
				{explorerPreset && explorerPreset.id !== 'reference'
					? t(lang, 'module.explorerPreset', { preset: explorerPreset.title[lang] })
					: t(lang, 'module.explorerReference')}
			</span>
		</a>
	{/if}

	{#if data.related.length}
		<section class="related">
			<h2>{t(lang, 'module.related')}</h2>
			<ul>
				{#each data.related as r (r.chapter + r.slug)}
					<li>
						<a class="panel" href={moduleHref(lang, r.chapter, r.slug)}>
							<strong>{r.title[lang]}</strong>
							<span>{r.summary[lang]}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<nav class="pager">
		{#if data.prev}
			<a href={moduleHref(lang, data.prev.chapter, data.prev.slug)}>
				<small>← {t(lang, 'nav.prev')}</small>{data.prev.title[lang]}
			</a>
		{/if}
		{#if data.next}
			<a class="next" href={moduleHref(lang, data.next.chapter, data.next.slug)}>
				<small>{t(lang, 'nav.next')} →</small>{data.next.title[lang]}
			</a>
		{/if}
	</nav>
</article>

<style>
	article {
		max-width: var(--content-width);
	}
	.lab {
		display: grid;
		gap: 0.2rem;
		margin-top: 1.5rem;
		padding: 0.75rem 1rem;
		text-decoration: none;
		color: var(--ink);
		border-left: 4px solid var(--accent);
	}
	.lab span {
		color: var(--ink-2);
		font-size: 0.95rem;
	}
	.eyebrow {
		color: var(--accent);
		font-weight: 700;
		font-size: 0.85rem;
		text-decoration: none;
	}
	h1 {
		margin: 0.25rem 0 1rem;
		font-size: clamp(1.6rem, 3.5vw, 2.2rem);
	}
	/* Markdown paragraphs. `:where` keeps this at element specificity, so a class a component puts
	   on its own paragraphs (a Lesson's `.note`, TerminalTask's `.setup`) sets their size. */
	:where(.content) :global(p) {
		font-size: 1.05rem;
	}
	.content :global(h2) {
		margin-top: 2rem;
	}
	/* Markdown tables in the text. */
	.content > :global(table) {
		display: block;
		max-width: 100%;
		overflow-x: auto;
		border-collapse: collapse;
		margin: 1rem 0;
	}
	.content > :global(table th),
	.content > :global(table td) {
		padding: 0.4rem 0.8rem;
		border-bottom: 1px solid var(--border);
		text-align: left;
	}
	.content > :global(table thead th) {
		border-bottom-width: 2px;
		color: var(--ink-2);
	}
	.related {
		margin-top: 3rem;
	}
	.related h2 {
		font-size: 1.1rem;
		margin: 0 0 0.75rem;
	}
	.related ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 0.75rem;
	}
	.related a {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		height: 100%;
		color: inherit;
		text-decoration: none;
		padding: 0.75rem 0.9rem;
	}
	.related a:hover {
		border-color: var(--accent);
	}
	.related strong {
		color: var(--accent);
	}
	.related span {
		font-size: 0.88rem;
		color: var(--ink-2);
	}
	.pager {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		margin-top: 3rem;
		border-top: 1px solid var(--border);
		padding-top: 1.25rem;
	}
	.pager a {
		display: flex;
		flex-direction: column;
		text-decoration: none;
		font-weight: 600;
	}
	.pager small {
		color: var(--muted);
		font-weight: 400;
	}
	.pager .next {
		margin-left: auto;
		text-align: right;
	}
</style>
