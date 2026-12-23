<!-- A top-level page that is still being built (Config Lab, Session Explorer, Missions). -->
<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import { t, type Lang, type MessageKey } from '#lib/i18n/index.ts';

	let { lang, title, intro }: { lang: Lang; title: MessageKey; intro: MessageKey } = $props();
</script>

<PageMeta title={`${t(lang, title)} – ClaudeLab101`} description={t(lang, intro)} {lang} />

<div class="wrap">
	<h1>{t(lang, title)}</h1>
	<p class="lead">{t(lang, intro)}</p>
	<p class="soon panel">{t(lang, 'placeholder.soon')}</p>
</div>

<style>
	.wrap {
		max-width: var(--content-width);
	}
	.lead {
		font-size: 1.1rem;
		color: var(--ink-2);
	}
	.soon {
		color: var(--muted);
		padding: 0.75rem 1rem;
	}
</style>
