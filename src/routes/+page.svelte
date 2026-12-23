<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { homeHref } from '#lib/paths.ts';

	// Static hosting has no server-side redirect, so pick the language in the browser.
	onMount(() => {
		const lang = navigator.language?.toLowerCase().startsWith('de') ? 'de' : 'en';
		goto(homeHref(lang), { replaceState: true });
	});
</script>

<svelte:head>
	<title>ClaudeLab101</title>
</svelte:head>

<main style="padding: 2rem; text-align: center">
	<p><a href={homeHref('en')}>English</a> · <a href={homeHref('de')}>Deutsch</a></p>
</main>
