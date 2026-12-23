<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	let {
		children,
		variant = 'secondary',
		...rest
	}: HTMLButtonAttributes & { children: Snippet; variant?: 'primary' | 'secondary' } = $props();
</script>

<button class={variant} type="button" {...rest}>{@render children()}</button>

<style>
	button {
		border-radius: 8px;
		padding: 0.4rem 0.85rem;
		font-size: 0.9rem;
		font-weight: 600;
		cursor: pointer;
		border: 1px solid var(--border);
		background: var(--surface-2);
		color: var(--ink);
		white-space: nowrap;
	}
	button:hover:not(:disabled) {
		border-color: var(--accent);
	}
	button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.primary {
		background: var(--accent-fill);
		border-color: var(--accent-fill);
		color: var(--accent-ink);
	}
</style>
