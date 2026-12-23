<!--
	The couchette session with or without each test hook: two switches, the transcript the session
	simulator plays (sim/session via play.ts), worded by the Explorer's captions, and whether the
	broken test got fixed before Claude stopped. This component only renders the trace.
-->
<script lang="ts">
	import { caption } from '#lib/explorer/captions.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import { prompt, says } from './examples.ts';
	import { play, setupWith } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			hooks: 'Hooks in lab/after-edits.json',
			post: 'PostToolUse on Edit|Write: run the module’s tests',
			stop: 'Stop: run the fares and booking tests',
			session: 'The session',
			fixed: 'The fares test was fixed before Claude stopped.',
			broken: 'Claude stopped with the fares test still failing, and nothing told it so.'
		},
		de: {
			hooks: 'Hooks in lab/after-edits.json',
			post: 'PostToolUse auf Edit|Write: die Tests des Moduls laufen lassen',
			stop: 'Stop: die Tarif- und Buchungstests laufen lassen',
			session: 'Die Sitzung',
			fixed: 'Der Tarif-Test war repariert, bevor Claude aufgehört hat.',
			broken:
				'Claude hat aufgehört, während der Tarif-Test noch fehlschlägt, und nichts hat es ihm gesagt.'
		}
	};
	const s = $derived(L[lang]);

	let post = $state(true);
	let stop = $state(false);

	const events = $derived([...(post ? ['PostToolUse'] : []), ...(stop ? ['Stop'] : [])] as (
		'PostToolUse' | 'Stop'
	)[]);
	const trace = $derived(play(events));
	const setup = setupWith([]);
	const words = { prompts: { couchette: prompt }, says };
	const rows = $derived(
		trace.events
			.filter((e) => e.kind !== 'start')
			.map((e) => ({ e, c: caption(e, trace, setup, lang, words) }))
	);
	const fixed = $derived(
		trace.events.some((e) => e.kind === 'tool' && e.id.startsWith('editTest'))
	);
	const feedback = (e: (typeof rows)[number]['e']) =>
		(e.kind === 'tool' && e.post?.effect.blocked) || (e.kind === 'stop' && e.continues);
</script>

<div class="lesson">
	<fieldset>
		<legend>{s.hooks}</legend>
		<label><input type="checkbox" bind:checked={post} /> {s.post}</label>
		<label><input type="checkbox" bind:checked={stop} /> {s.stop}</label>
	</fieldset>

	<h3>{s.session}</h3>
	<ol class="transcript" aria-live="polite">
		{#each rows as { e, c }, i (i)}
			<li class:instead={'instead' in e && e.instead} class:feedback={feedback(e)}>
				<p class="title">
					{#if e.kind === 'tool'}<code>{c.title}</code>{:else}<b>{c.title}</b>{/if}
				</p>
				<p class="text">{c.text}</p>
				{#if e.kind === 'tool' && e.post?.effect.blocked}
					<pre>{e.post.effect.reasons.join('\n')}</pre>
				{:else if e.kind === 'stop' && e.continues}
					<pre>{e.hooks?.effect.reasons.join('\n')}</pre>
				{/if}
			</li>
		{/each}
	</ol>
	<p class="verdict" class:ok={fixed}>{fixed ? s.fixed : s.broken}</p>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	fieldset {
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.5rem 0.8rem 0.7rem;
		display: grid;
		gap: 0.35rem;
	}
	legend {
		font-weight: 600;
		font-size: 0.95rem;
		padding: 0 0.3rem;
	}
	label {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
	}
	h3 {
		font-size: 1rem;
		margin: 1rem 0 0.4rem;
	}
	.transcript {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.4rem;
	}
	.transcript li {
		padding: 0.4rem 0.7rem;
		border: 1px solid var(--border);
		border-left: 4px solid var(--border);
		border-radius: 0 8px 8px 0;
		background: var(--surface);
	}
	.transcript li.instead {
		margin-left: 1.25rem;
	}
	.transcript li.feedback {
		border-left-color: var(--series-2);
	}
	.title,
	.text {
		margin: 0;
	}
	.text {
		font-size: 0.92rem;
		color: var(--ink-2);
	}
	code {
		font-size: 0.85rem;
	}
	pre {
		margin: 0.4rem 0 0;
		padding: 0.4rem 0.6rem;
		font-size: 0.78rem;
		background: var(--surface-2);
		border-radius: 6px;
		white-space: pre-wrap;
	}
	.verdict {
		margin: 0.75rem 0 0;
		padding: 0.45rem 0.7rem;
		border-left: 4px solid var(--critical);
		background: color-mix(in srgb, var(--critical) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
	}
	.verdict.ok {
		border-left-color: var(--good);
		background: color-mix(in srgb, var(--good) 8%, var(--surface));
	}
</style>
