<script lang="ts">
	let { label }: { label: string } = $props();

	function toggle() {
		const root = document.documentElement;
		const current =
			root.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
		const next = current === 'dark' ? 'light' : 'dark';
		root.dataset.theme = next;
		try {
			localStorage.setItem('theme', next);
		} catch {
			// Storage can be unavailable (private mode); the toggle still works for this page view.
		}
	}
</script>

<button onclick={toggle} aria-label={label} title={label}>
	<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
		<path d="M12 3a9 9 0 1 0 0 18z" fill="currentColor" />
		<circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" stroke-width="1.5" />
	</svg>
</button>

<style>
	button {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
	}
	button:hover {
		border-color: var(--accent);
	}
</style>
