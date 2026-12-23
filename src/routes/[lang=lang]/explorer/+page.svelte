<script lang="ts">
	import Placeholder from '#lib/ui/Placeholder.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Placeholder lang={data.lang} title="nav.explorer" intro="home.explorer" />
