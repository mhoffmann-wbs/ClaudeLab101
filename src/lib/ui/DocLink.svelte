<!--
	Inline link to the official Claude Code docs in the reader's language:
	<DocLink page="permissions" anchor="wildcard-patterns">wildcard patterns</DocLink>. Without children
	it shows the page title. Use it in content wherever a feature is named.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { currentLang } from '#lib/i18n/index.ts';
	import { ccDoc, ccPages, type CcPage } from '#lib/docs/claudeCode.ts';

	let { page, anchor, children }: { page: CcPage; anchor?: string; children?: Snippet } = $props();
	const lang = $derived(currentLang());
</script>

<a class="doc" href={ccDoc(page, lang, anchor)} target="_blank" rel="noopener external">
	{#if children}{@render children()}{:else}{ccPages[page][lang]}{/if}
</a>
