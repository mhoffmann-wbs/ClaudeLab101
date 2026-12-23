<!--
	Link card with an illustration on top (start page and chapter pages). Hovering or focusing it
	plays the illustration's animation (see art.css).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import './art.css';

	let {
		href,
		art,
		children,
		meta
	}: { href: string; art?: Snippet; children: Snippet; meta?: Snippet } = $props();
</script>

<a class="tile" {href}>
	{#if art}
		<div class="art-frame">{@render art()}</div>
	{/if}
	<div class="body">
		{@render children()}
		{#if meta}
			<span class="meta">
				{@render meta()}
				<span class="arrow" aria-hidden="true">→</span>
			</span>
		{/if}
	</div>
</a>

<style>
	.tile {
		display: flex;
		flex-direction: column;
		height: 100%;
		overflow: hidden;
		color: inherit;
		text-decoration: none;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: calc(var(--radius) + 4px);
		box-shadow: var(--shadow);
		transition:
			border-color 0.2s,
			box-shadow 0.2s,
			transform 0.2s;
	}
	.tile:hover,
	.tile:focus-visible {
		border-color: var(--accent);
		box-shadow: 0 6px 24px color-mix(in srgb, var(--accent) 18%, transparent);
	}
	.art-frame {
		height: 150px;
		padding: 1rem 1.5rem 0.75rem;
		background:
			radial-gradient(
				circle at 50% 120%,
				color-mix(in srgb, var(--accent) 10%, transparent),
				transparent 70%
			),
			var(--surface-2);
		border-bottom: 1px solid var(--border);
	}
	.body {
		display: flex;
		flex-direction: column;
		flex: 1;
		padding: 1rem 1.25rem 1.1rem;
	}
	.body :global(p) {
		color: var(--ink-2);
		margin: 0 0 1rem;
		flex: 1;
	}
	.body :global(p:last-child) {
		margin-bottom: 0;
	}
	.meta {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.arrow {
		display: inline-block;
		margin-left: 0.25rem;
		transition: transform 0.2s;
	}
	.tile:hover .arrow,
	.tile:focus-visible .arrow {
		transform: translateX(4px);
	}
	@media (prefers-reduced-motion: no-preference) {
		.tile:hover,
		.tile:focus-visible {
			transform: translateY(-3px);
		}
	}
</style>
