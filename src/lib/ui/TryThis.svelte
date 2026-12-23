<script lang="ts">
	import type { Snippet } from 'svelte';
	import { currentLang, t } from '#lib/i18n/index.ts';

	let { children }: { children: Snippet } = $props();
</script>

<section class="try">
	<h2>{t(currentLang(), 'module.tryThis')}</h2>
	{@render children()}
</section>

<style>
	.try {
		border-left: 4px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 7%, var(--surface));
		border-radius: 0 var(--radius) var(--radius) 0;
		padding: 0.75rem 1.25rem;
		margin: 1.5rem 0;
	}
	h2 {
		font-size: 1rem !important;
		margin: 0.25rem 0 0.25rem !important;
		color: var(--accent);
	}
	.try :global(ul),
	.try :global(ol) {
		margin: 0.25rem 0;
		padding-left: 1.25rem;
	}
	.try :global(li) {
		margin: 0.35rem 0;
	}
</style>
