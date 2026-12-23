<!--
	The cabin fix with three prompts (no check, run the tests, test first) and with or without the
	allow rule for `npm test`: the transcript the session simulator plays (sim/session via play.ts),
	worded by the Explorer's captions, with what each test run printed, how often you were asked, and
	what the check showed. This component only renders the trace.
-->
<script lang="ts">
	import { caption } from '#lib/explorer/captions.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { checks, outputs, prompts, says, type Check } from './examples.ts';
	import { play, promptCount, setupWith } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			prompt: 'Your prompt asks for',
			check: {
				none: 'just the fix',
				run: 'the fix, then the tests',
				testFirst: 'a failing test first'
			} as Record<Check, string>,
			allow: 'lab/verify.json allows Bash(npm test)',
			session: 'The session (acceptEdits)',
			asked: (n: number) =>
				n === 0
					? 'Claude Code never asked you.'
					: n === 1
						? 'Claude Code asked you once.'
						: `Claude Code asked you ${n} times.`,
			verdict: {
				none: 'Nothing checked the fix. Claude says it’s done because the code looks right.',
				run: 'The tests pass, but they passed before the fix too: none of them books a couple into a half-taken cabin.',
				testFirst:
					'A test that failed without the fix passes with it. That is evidence the fix works.'
			} as Record<Check, string>
		},
		de: {
			prompt: 'Dein Prompt verlangt',
			check: {
				none: 'nur die Reparatur',
				run: 'die Reparatur, dann die Tests',
				testFirst: 'zuerst einen fehlschlagenden Test'
			} as Record<Check, string>,
			allow: 'lab/verify.json erlaubt Bash(npm test)',
			session: 'Die Sitzung (acceptEdits)',
			asked: (n: number) =>
				n === 0
					? 'Claude Code hat dich kein einziges Mal gefragt.'
					: n === 1
						? 'Claude Code hat dich einmal gefragt.'
						: `Claude Code hat dich ${n}-mal gefragt.`,
			verdict: {
				none: 'Nichts hat die Reparatur geprüft. Claude sagt, es sei fertig, weil der Code richtig aussieht.',
				run: 'Die Tests laufen durch, aber das taten sie auch vor der Reparatur: Keiner bucht ein Paar in ein halb belegtes Abteil.',
				testFirst:
					'Ein Test, der ohne die Reparatur fehlschlug, läuft mit ihr durch. Das ist ein Beleg, dass sie wirkt.'
			} as Record<Check, string>
		}
	};
	const s = $derived(L[lang]);

	let check = $state<Check>('testFirst');
	let allow = $state(true);

	const trace = $derived(play(check, allow));
	const setup = $derived(setupWith(allow));
	const words = $derived({ prompts: { fix: prompts[check] }, says });
	const rows = $derived(
		trace.events
			.filter((e) => e.kind !== 'start')
			.map((e) => ({ e, c: caption(e, trace, setup, lang, words) }))
	);
	const asked = $derived(promptCount(trace));
	const out = (e: (typeof rows)[number]['e']) => (e.kind === 'tool' ? outputs[e.id] : undefined);
</script>

<div class="lesson">
	<div class="controls">
		<SegmentedControl
			label={s.prompt}
			options={checks.map((c) => ({ value: c, label: s.check[c] }))}
			bind:value={check}
		/>
		<label><input type="checkbox" bind:checked={allow} /> <code>{s.allow}</code></label>
	</div>

	<h3>{s.session}</h3>
	<ol class="transcript" aria-live="polite">
		{#each rows as { e, c }, i (i)}
			{@const o = out(e)}
			<li
				class:asked={e.kind === 'tool' && e.prompt}
				class:red={o && !o.pass}
				class:green={o?.pass}
			>
				<p class="title">
					{#if e.kind === 'tool'}<code>{c.title}</code>{:else}<b>{c.title}</b>{/if}
				</p>
				<p class="text">{c.text}</p>
				{#if o}<pre>{o.text}</pre>{/if}
			</li>
		{/each}
	</ol>
	<p class="count">{s.asked(asked)}</p>
	<p class="verdict" class:ok={check === 'testFirst'}>{s.verdict[check]}</p>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	.controls {
		display: grid;
		gap: 0.6rem;
		justify-items: start;
	}
	.controls label {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
	}
	.controls code {
		font-size: 0.85rem;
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
	.transcript li.asked {
		border-left-color: var(--series-2);
	}
	.transcript li.red {
		border-left-color: var(--critical);
	}
	.transcript li.green {
		border-left-color: var(--good);
	}
	.title,
	.text {
		margin: 0;
	}
	.text {
		font-size: 0.92rem;
		color: var(--ink-2);
	}
	.title code {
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
	.count {
		margin: 0.75rem 0 0;
		color: var(--ink-2);
	}
	.verdict {
		margin: 0.5rem 0 0;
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
