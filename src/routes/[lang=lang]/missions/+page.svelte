<script lang="ts">
	import { onMount } from 'svelte';
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { chapters } from '#lib/modules/chapters.ts';
	import { missionsOf } from '#lib/missions/index.ts';
	import { progress } from '#lib/missions/progress.svelte.ts';
	import { chapterHref, missionHref } from '#lib/paths.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);

	onMount(() => progress.load());
</script>

<PageMeta
	title={`${t(lang, 'missions.title')} – ClaudeLab101`}
	description={t(lang, 'missions.intro')}
	{lang}
/>

<div class="wrap">
	<header>
		<h1>{t(lang, 'missions.title')}</h1>
		<p class="lead">{t(lang, 'missions.intro')}</p>
	</header>

	{#each chapters as c (c.id)}
		{@const list = missionsOf(c.id)}
		{#if list.length}
			<section>
				<h2>
					<span class="num">{c.number}</span>
					{c.title[lang]}
				</h2>
				<p class="learn">
					<a href={chapterHref(lang, c.id)}>
						{t(lang, 'missions.chapterLink', { n: c.number, chapter: c.title[lang] })}
					</a>
				</p>
				<ol class="missions">
					{#each list as m (m.id)}
						{@const complete = progress.isComplete(m.id)}
						<li>
							<a class="panel" class:complete href={missionHref(lang, m.id)}>
								<strong>{m.title[lang]}</strong>
								<span class="status">
									{#if complete}
										<span class="check" aria-hidden="true">✓</span>
										{t(lang, 'missions.complete')}
									{:else}
										{t(lang, 'missions.goalCount', { n: m.goals.length })}
									{/if}
								</span>
							</a>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	{/each}
</div>

<style>
	header {
		max-width: var(--content-width);
		margin-bottom: 1.5rem;
	}
	h1 {
		margin: 0.25rem 0 0.5rem;
	}
	.lead {
		font-size: 1.1rem;
		color: var(--ink-2);
	}
	section {
		margin-top: 2rem;
	}
	h2 {
		font-size: 1.2rem;
		margin: 0;
	}
	.num {
		color: var(--accent);
		margin-right: 0.3rem;
	}
	.learn {
		margin: 0.2rem 0 0.75rem;
		font-size: 0.9rem;
	}
	.missions {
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
		gap: 0.35rem;
		height: 100%;
		padding: 0.8rem 1rem;
		color: inherit;
		text-decoration: none;
	}
	.missions a:hover {
		border-color: var(--accent);
	}
	.missions strong {
		color: var(--accent);
	}
	.status {
		font-size: 0.88rem;
		color: var(--ink-2);
	}
	.complete .status {
		color: var(--ink);
		font-weight: 600;
	}
	.check {
		color: var(--good);
	}
</style>
