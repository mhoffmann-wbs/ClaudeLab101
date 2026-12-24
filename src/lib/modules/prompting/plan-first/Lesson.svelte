<!--
	One task, four ways to handle Claude's wrong turn: a follow-up message, /rewind and a better prompt,
	/clear and a better prompt, or a plan you correct before any code exists. A table compares all four
	(requests, Claude's edits, the first attempt in the context); the transcript plays the chosen one
	(play.ts → sim/session and its checkpoints, worded by the Explorer's captions). Renders only.
-->
<script lang="ts">
	import { caption, type Caption } from '#lib/explorer/captions.ts';
	import type { TraceEvent } from '#lib/sim/session/run.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { approaches, prompts, says, testOutput, type Approach } from './examples.ts';
	import { play, setup, type Gap } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			approach: 'How you go about it',
			approaches: {
				correct: 'straight in, then correct',
				rewind: 'straight in, then /rewind',
				clear: 'straight in, then /clear',
				plan: 'plan first'
			} as Record<Approach, string>,
			compare: 'The four side by side',
			cols: ['Approach', 'Requests', 'Claude’s edits', 'First attempt in the context'],
			yes: 'yes',
			no: 'no',
			session: 'The session',
			gapTitle: { rewind: '/rewind', clear: '/clear' },
			gap: (g: Gap) =>
				g.kind === 'rewind'
					? `You pick your first prompt and Restore code and conversation. Claude Code restores ${g.restored.join(', ')} and drops the conversation from that prompt on. The prompt goes back into the input, and you rewrite it.`
					: `A new conversation with an empty context. The files stay as they are: ${g.kept.join(', ')} still hold the first attempt.`,
			request: (n: number) => `request ${n}`,
			context: (n: string) => `context ${n} tokens`
		},
		de: {
			approach: 'Wie du vorgehst',
			approaches: {
				correct: 'direkt los, dann korrigieren',
				rewind: 'direkt los, dann /rewind',
				clear: 'direkt los, dann /clear',
				plan: 'erst planen'
			} as Record<Approach, string>,
			compare: 'Die vier im Vergleich',
			cols: ['Vorgehen', 'Anfragen', 'Claudes Bearbeitungen', 'Erster Versuch im Kontext'],
			yes: 'ja',
			no: 'nein',
			session: 'Die Sitzung',
			gapTitle: { rewind: '/rewind', clear: '/clear' },
			gap: (g: Gap) =>
				g.kind === 'rewind'
					? `Du wählst deinen ersten Prompt und Restore code and conversation. Claude Code stellt ${g.restored.join(', ')} wieder her und verwirft das Gespräch ab diesem Prompt. Der Prompt steht wieder in der Eingabe, und du schreibst ihn neu.`
					: `Ein neues Gespräch mit leerem Kontext. Die Dateien bleiben, wie sie sind: ${g.kept.join(', ')} enthalten noch den ersten Versuch.`,
			request: (n: number) => `Anfrage ${n}`,
			context: (n: string) => `Kontext ${n} Tokens`
		}
	};
	const s = $derived(L[lang]);
	const num = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
	const words = { prompts, says };

	let approach = $state<Approach>('correct');
	const all = approaches.map((a) => ({ a, p: play(a) }));
	const played = $derived(all.find((x) => x.a === approach)!.p);

	type Row =
		| { kind: 'event'; e: TraceEvent; c: Caption; request?: number; output?: string }
		| { kind: 'gap'; gap: Gap };
	const rows = $derived.by(() => {
		let n = 0;
		const out: Row[] = [];
		played.runs.forEach((run, i) => {
			if (i === 1 && played.gap) out.push({ kind: 'gap', gap: played.gap });
			for (const e of run.trace.events) {
				if (e.kind === 'start') continue;
				const step = e.kind === 'tool' || e.kind === 'say';
				out.push({
					kind: 'event',
					e,
					c: caption(e, run.trace, setup, lang, words),
					request: step ? ++n : undefined,
					output: e.kind === 'tool' && e.call.tool === 'Bash' ? testOutput : undefined
				});
			}
		});
		return out;
	});
</script>

<div class="lesson">
	<div class="field">
		<span class="lbl">{s.approach}</span>
		<SegmentedControl
			label={s.approach}
			bind:value={approach}
			options={approaches.map((v) => ({ value: v, label: s.approaches[v] }))}
		/>
	</div>

	<h3>{s.compare}</h3>
	<div class="scroll">
		<table>
			<thead>
				<tr>
					{#each s.cols as c, i (i)}<th scope="col">{c}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each all as { a, p } (a)}
					<tr class:on={a === approach}>
						<th scope="row">{s.approaches[a]}</th>
						<td>{p.requests}</td>
						<td>{p.edits}</td>
						<td>{p.firstAttemptInContext ? s.yes : s.no}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<h3>{s.session}</h3>
	<ol class="transcript" aria-live="polite">
		{#each rows as row, i (i)}
			{#if row.kind === 'gap'}
				<li class="gap">
					<p class="title"><code>{s.gapTitle[row.gap.kind]}</code></p>
					<p class="text">{s.gap(row.gap)}</p>
				</li>
			{:else}
				<li class="{row.e.kind} {row.c.tone ?? ''}">
					<p class="title">
						{#if row.e.kind === 'tool'}<code>{row.c.title}</code>{:else}<b>{row.c.title}</b>{/if}
					</p>
					<p class="text">{row.c.text}</p>
					{#if row.output}<pre>{row.output}</pre>{/if}
					{#if row.request}
						<p class="meta">{s.request(row.request)} · {s.context(num(row.e.context.total))}</p>
					{/if}
				</li>
			{/if}
		{/each}
	</ol>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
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
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	th,
	td {
		padding: 0.3rem 0.7rem;
		border-bottom: 1px solid var(--border);
		text-align: left;
	}
	td {
		text-align: right;
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
	}
	tbody th {
		font-weight: normal;
	}
	tr.on {
		background: var(--surface-2);
	}
	tr.on th {
		font-weight: 600;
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
	.transcript li.prompt {
		border-left-color: var(--ink);
	}
	.transcript li.good {
		border-left-color: var(--good);
	}
	.transcript li.gap {
		border-left-color: var(--series-2);
		background: var(--surface-2);
	}
	.transcript li.stop {
		background: var(--surface-2);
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
