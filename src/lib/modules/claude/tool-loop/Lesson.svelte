<!--
	One prompt as the agentic loop: each of Claude's steps with its phase (gather, act, verify), what
	Claude Code did with the call, and the context it goes back into. For the couchette change you can
	step in while the first test run goes: Esc, or a queued message. The trace comes from sim/session
	(play.ts), worded by the Explorer's captions; this component only renders it.
-->
<script lang="ts">
	import { caption } from '#lib/explorer/captions.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		outputs,
		phaseOf,
		prompts,
		says,
		stepIns,
		tasks,
		type Phase,
		type StepIn,
		type Task
	} from './examples.ts';
	import { play, setup } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			task: 'Your prompt',
			tasks: { question: 'A question', change: 'A change' } as Record<Task, string>,
			stepIn: 'While the first npm test runs, you',
			stepIns: {
				nothing: 'wait',
				esc: 'press Esc',
				queue: 'type a message and press Enter'
			} as Record<StepIn, string>,
			phase: { gather: 'gather', act: 'act', verify: 'verify' } as Record<Phase, string>,
			answer: 'answer',
			request: (n: number) => `request ${n}`,
			context: (n: string) => `context ${n} tokens`,
			loop: 'The loop',
			requests: (n: number) => `${n} requests to the model for one prompt.`,
			changed: 'Files changed',
			none: 'none'
		},
		de: {
			task: 'Dein Prompt',
			tasks: { question: 'Eine Frage', change: 'Eine Änderung' } as Record<Task, string>,
			stepIn: 'Während das erste npm test läuft,',
			stepIns: {
				nothing: 'wartest du',
				esc: 'drückst du Esc',
				queue: 'tippst du eine Nachricht und drückst Enter'
			} as Record<StepIn, string>,
			phase: { gather: 'sammeln', act: 'handeln', verify: 'prüfen' } as Record<Phase, string>,
			answer: 'Antwort',
			request: (n: number) => `Anfrage ${n}`,
			context: (n: string) => `Kontext ${n} Tokens`,
			loop: 'Die Schleife',
			requests: (n: number) => `${n} Anfragen ans Modell für einen Prompt.`,
			changed: 'Geänderte Dateien',
			none: 'keine'
		}
	};
	const s = $derived(L[lang]);

	let task = $state<Task>('change');
	let stepIn = $state<StepIn>('nothing');

	const played = $derived(play(task, stepIn));
	const words = { prompts, says };
	const num = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

	/** Each event with its caption and, for Claude's steps, the request number and phase. */
	const rows = $derived.by(() => {
		let n = 0;
		return played.trace.events
			.filter((e) => e.kind !== 'start')
			.map((e) => {
				const step = e.kind === 'tool' || e.kind === 'say';
				return {
					e,
					c: caption(e, played.trace, setup, lang, words),
					request: step ? ++n : undefined,
					phase: e.kind === 'tool' ? phaseOf[e.id] : undefined,
					output: e.kind === 'tool' && e.status === 'ran' ? outputs[e.id] : undefined
				};
			});
	});
	/** The loop at a glance: one chip per request. */
	const chips = $derived(rows.filter((r) => r.request).map((r) => r.phase ?? 'answer'));
</script>

<div class="lesson">
	<div class="controls">
		<div class="field">
			<span class="lbl">{s.task}</span>
			<SegmentedControl
				label={s.task}
				bind:value={task}
				options={tasks.map((v) => ({ value: v, label: s.tasks[v] }))}
			/>
		</div>
		{#if task === 'change'}
			<div class="field">
				<span class="lbl">{s.stepIn}</span>
				<SegmentedControl
					label={s.stepIn}
					bind:value={stepIn}
					options={stepIns.map((v) => ({ value: v, label: s.stepIns[v] }))}
				/>
			</div>
		{/if}
	</div>

	<h3>{s.loop}</h3>
	<ol class="chips" aria-label={s.requests(played.requests)}>
		{#each chips as chip, i (i)}
			<li class={chip}>{chip === 'answer' ? s.answer : s.phase[chip]}</li>
		{/each}
	</ol>
	<p class="sum">
		{s.requests(played.requests)}
		{s.changed}: {#if played.changed.length}{#each played.changed as f, i (f)}{#if i},
				{/if}<code>{f}</code>{/each}{:else}{s.none}{/if}.
	</p>

	<ol class="transcript" aria-live="polite">
		{#each rows as { e, c, request, phase, output }, i (i)}
			<li class="{e.kind} {c.tone ?? ''}">
				<p class="title">
					{#if e.kind === 'tool'}<code>{c.title}</code>{:else}<b>{c.title}</b>{/if}
					{#if phase}<span class="chip {phase}">{s.phase[phase]}</span>{/if}
				</p>
				<p class="text">{c.text}</p>
				{#if output}<pre>{output.text}</pre>{/if}
				{#if request}
					<p class="meta">{s.request(request)} · {s.context(num(e.context.total))}</p>
				{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	.controls {
		display: grid;
		gap: 0.75rem;
	}
	.field {
		display: grid;
		gap: 0.25rem;
		justify-items: start;
	}
	.lbl {
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	h3 {
		font-size: 1rem;
		margin: 1.1rem 0 0.4rem;
	}
	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chips li,
	.chip {
		font-size: 0.8rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: var(--surface-2);
		color: var(--ink);
	}
	.chips li + li::before {
		content: '→ ';
		color: var(--ink-2);
	}
	.gather {
		border-left: 4px solid var(--series-1) !important;
	}
	.act {
		border-left: 4px solid var(--series-2) !important;
	}
	.verify {
		border-left: 4px solid var(--series-3) !important;
	}
	.lesson .sum {
		font-size: 0.9rem;
		color: var(--ink-2);
		margin: 0.5rem 0 0.8rem;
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
	.transcript li.queued,
	.transcript li.prompt {
		border-left-color: var(--ink);
	}
	.transcript li.stop {
		background: var(--surface-2);
	}
	.title {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		flex-wrap: wrap;
	}
	.lesson .title,
	.lesson .text,
	.lesson .meta {
		margin: 0;
	}
	.lesson .text {
		font-size: 0.92rem;
		color: var(--ink-2);
	}
	.lesson .meta {
		font-size: 0.8rem;
		color: var(--ink-2);
		margin-top: 0.2rem;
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
</style>
