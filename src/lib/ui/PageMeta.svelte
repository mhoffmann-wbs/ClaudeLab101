<script lang="ts">
	import type { Lang } from '#lib/i18n/langs.ts';

	// Title, description and Open Graph tags for link previews.
	let { title, description, lang }: { title: string; description: string; lang: Lang } = $props();
	// Soft hyphens (used in long titles for line breaking) don't belong in link previews.
	const plain = $derived(title.replaceAll('\u00AD', ''));
</script>

<svelte:head>
	<title>{plain}</title>
	<meta name="description" content={description} />
	<meta property="og:title" content={plain} />
	<meta property="og:description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="ClaudeLab101" />
	<meta property="og:locale" content={lang === 'de' ? 'de_DE' : 'en_US'} />
</svelte:head>
