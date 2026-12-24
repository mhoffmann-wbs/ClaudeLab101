<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { getMission } from '#lib/missions/index.ts';
	import { chapterHref, missionsHref } from '#lib/paths.ts';
	import Mission from './Mission.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const mission = $derived(getMission(data.id)!);
	const next = $derived(data.next ? getMission(data.next) : undefined);
</script>

<PageMeta
	title={`${mission.title[lang]} – ${t(lang, 'missions.title')} – ClaudeLab101`}
	description={mission.story[lang].split('\n')[0].replaceAll('`', '').replaceAll('**', '')}
	{lang}
/>

<article>
	<p class="eyebrow">
		<a href={missionsHref(lang)}>{t(lang, 'missions.title')}</a>
		·
		<a href={chapterHref(lang, data.chapter.id)}>
			{t(lang, 'chapter.label', { n: data.chapter.number })}: {data.chapter.title[lang]}
		</a>
	</p>
	<h1>{mission.title[lang]}</h1>
	{#key mission.id}
		<Mission {mission} {next} {lang} />
	{/key}
</article>

<style>
	.eyebrow {
		font-weight: 700;
		font-size: 0.85rem;
		margin: 0;
	}
	.eyebrow a {
		color: var(--accent);
		text-decoration: none;
	}
	h1 {
		margin: 0.25rem 0 1rem;
		font-size: clamp(1.6rem, 3.5vw, 2.2rem);
	}
</style>
