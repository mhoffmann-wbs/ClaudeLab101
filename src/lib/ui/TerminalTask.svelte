<!--
	A task to do in your own terminal, in the Night Train starter repo: how to start Claude Code, what to
	type, what you should see and (optionally) what to do if you see something else.
	<TerminalTask prompt="Run the tests" expect="Claude asks before `npm test` …" />
	The texts are plain strings with `code` and **bold** (RichText); write them per language in the
	content file. Use `command` instead of `prompt` for a shell command run outside Claude Code.
-->
<script lang="ts">
	import { asset } from '$app/paths';
	import { currentLang, t } from '#lib/i18n/index.ts';
	import { STARTER_DIR, STARTER_ZIP } from '#lib/starter/index.ts';
	import RichText from './RichText.svelte';

	let {
		start = 'claude',
		prompt,
		command,
		expect,
		instead
	}: {
		start?: string;
		prompt?: string;
		command?: string;
		expect: string;
		instead?: string;
	} = $props();
	const uid = $props.id();
	const lang = $derived(currentLang());
	const line = $derived(command ?? prompt ?? '');
	let copied = $state(false);

	async function copy() {
		await navigator.clipboard.writeText(line);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<section class="task" aria-labelledby="{uid}-h">
	<h2 id="{uid}-h">{t(lang, 'terminal.heading')}</h2>
	{#if prompt}
		<p class="setup">
			{t(lang, 'terminal.setup')} <code>{start}</code>.
			{#if STARTER_ZIP}
				<!-- The zip is built into static/ at build time, so it isn't among asset()'s known files. -->
				<a href={asset(STARTER_ZIP as Parameters<typeof asset>[0])} download>
					{t(lang, 'terminal.download')}
				</a>
				(<code>{STARTER_DIR}/</code>)
			{/if}
		</p>
	{/if}
	<div class="line">
		<!-- A long line scrolls sideways; the keyboard must reach it (axe: scrollable-region-focusable). -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<pre tabindex="0"><code
				><span class="sigil" aria-hidden="true">{prompt ? '>' : '$'}</span> {line}</code
			></pre>
		<button type="button" onclick={copy}>
			{t(lang, copied ? 'terminal.copied' : 'terminal.copy')}
		</button>
	</div>
	<h3>{t(lang, 'terminal.expect')}</h3>
	<RichText text={expect} />
	{#if instead}
		<h3>{t(lang, 'terminal.instead')}</h3>
		<RichText text={instead} />
	{/if}
</section>

<style>
	.task {
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		padding: 0.75rem 1.25rem;
		margin: 1.5rem 0;
	}
	h2 {
		font-size: 1rem !important;
		margin: 0.25rem 0 0.5rem !important;
	}
	h3 {
		font-size: 0.95rem;
		margin: 0.9rem 0 0.25rem;
	}
	.setup {
		font-size: 0.95rem !important;
		color: var(--ink-2);
		margin: 0 0 0.5rem;
	}
	.line {
		display: flex;
		gap: 0.5rem;
		align-items: stretch;
	}
	pre {
		flex: 1;
		margin: 0;
		overflow-x: auto;
	}
	.sigil {
		color: var(--muted);
	}
	button {
		flex: none;
	}
</style>
