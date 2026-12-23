<!-- The "Claude Code documentation" box at the end of a module: the module's `meta.docs`, in order. -->
<script lang="ts">
	import { currentLang, t } from '#lib/i18n/index.ts';
	import { ccPages, docHref, type DocRef } from '#lib/docs/claudeCode.ts';

	let { docs }: { docs: DocRef[] } = $props();
	const lang = $derived(currentLang());
</script>

<section class="docs" aria-labelledby="docs-heading">
	<h2 id="docs-heading">{t(lang, 'module.docs')}</h2>
	<ul>
		{#each docs as ref (docHref(ref))}
			<li>
				<a href={docHref(ref, lang)} target="_blank" rel="noopener external">
					{ccPages[ref.page][lang]}
				</a>
			</li>
		{/each}
	</ul>
	<p class="note">{t(lang, 'docs.note')}</p>
</section>

<style>
	.docs {
		margin-top: 2.5rem;
		padding: 0.75rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	h2 {
		font-size: 1rem;
		margin: 0.25rem 0 0.5rem;
	}
	ul {
		margin: 0;
		padding-left: 1.25rem;
	}
	li {
		margin: 0.3rem 0;
	}
	.note {
		margin: 0.5rem 0 0.25rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
