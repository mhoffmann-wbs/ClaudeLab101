<script lang="ts">
	import { page } from '$app/state';
	import { currentLang, t } from '#lib/i18n/index.ts';
	import { homeHref } from '#lib/paths.ts';

	const lang = $derived(currentLang());
</script>

<main style="padding: 3rem 1rem; text-align: center">
	<h1>{page.status === 404 ? t(lang, 'notFound.title') : page.status}</h1>
	<p><a href={homeHref(lang)}>{t(lang, 'notFound.back')}</a></p>
</main>
