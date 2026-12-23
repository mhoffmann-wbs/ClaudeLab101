<!--
	Plain text with `code` and **bold** spans (mission stories, hints, goals). Paragraphs are
	separated by a blank line; with `inline`, the text is rendered without paragraph tags.
-->
<script lang="ts">
	let { text, inline = false }: { text: string; inline?: boolean } = $props();

	const paragraphs = $derived(
		(inline ? [text.replace(/\s*\n\s*/g, ' ')] : text.split(/\n\s*\n/)).map((p) =>
			p
				.trim()
				.split(/(`[^`]+`|\*\*[^*]+\*\*)/)
				.filter(Boolean)
				.map((part) =>
					part.startsWith('`')
						? { kind: 'code' as const, text: part.slice(1, -1) }
						: part.startsWith('**')
							? { kind: 'bold' as const, text: part.slice(2, -2) }
							: { kind: 'text' as const, text: part }
				)
		)
	);
</script>

{#snippet spans(parts: (typeof paragraphs)[number])}
	{#each parts as part, i (i)}
		{#if part.kind === 'code'}<code>{part.text}</code>{:else if part.kind === 'bold'}<strong>
				{part.text}
			</strong>{:else}{part.text}{/if}
	{/each}
{/snippet}

{#if inline}
	{@render spans(paragraphs[0])}
{:else}
	{#each paragraphs as p, i (i)}
		<p>{@render spans(p)}</p>
	{/each}
{/if}
