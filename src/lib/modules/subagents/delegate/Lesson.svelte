<!--
	The logs question done by Claude itself or by a subagent (Explore, general-purpose), with a task
	that asks for a summary or for every failing line: your conversation's context, the subagent's
	own context, what the subagent starts with and what comes back. Every number comes from play.ts
	(sim/agents, sim/context); this component only renders it.
-->
<script lang="ts">
	import ContextBar from '#lib/explorer/ContextBar.svelte';
	import { num } from '#lib/explorer/captions.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { answer, reports, SEARCH, task, workers, type Report, type Worker } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			who: 'Who searches the logs',
			worker: { main: 'Claude itself', Explore: 'Explore', 'general-purpose': 'general-purpose' },
			what: 'The task asks back for',
			report: { summary: 'a summary', everyLine: 'every failing line' },
			yours: 'Your conversation',
			added: 'This question added {n} tokens to it.',
			theirs: 'The subagent’s own context window',
			starts: 'It starts with',
			start: {
				system: 'its own system prompt',
				task: 'the task Claude wrote',
				claudeMd: 'CLAUDE.md',
				git: 'a git status snapshot',
				conversation: 'your conversation'
			},
			yes: 'yes',
			no: 'no',
			never: 'never',
			taskLabel: 'The task',
			search: 'It runs',
			answer: 'Claude’s answer'
		},
		de: {
			who: 'Wer die Logs durchsucht',
			worker: { main: 'Claude selbst', Explore: 'Explore', 'general-purpose': 'general-purpose' },
			what: 'Die Aufgabe verlangt zurück',
			report: { summary: 'eine Zusammenfassung', everyLine: 'jede fehlgeschlagene Zeile' },
			yours: 'Deine Unterhaltung',
			added: 'Diese Frage hat ihr {n} Tokens hinzugefügt.',
			theirs: 'Das eigene Kontextfenster des Subagenten',
			starts: 'Er startet mit',
			start: {
				system: 'seinem eigenen System-Prompt',
				task: 'der Aufgabe, die Claude geschrieben hat',
				claudeMd: 'CLAUDE.md',
				git: 'einem Schnappschuss von git status',
				conversation: 'deiner Unterhaltung'
			},
			yes: 'ja',
			no: 'nein',
			never: 'nie',
			taskLabel: 'Die Aufgabe',
			search: 'Er führt aus',
			answer: 'Claudes Antwort'
		}
	};
	const s = $derived(L[lang]);

	let worker = $state<Worker>('Explore');
	let report = $state<Report>('summary');
	const p = $derived(play(worker, report));
	const has = (label: string) => p.sub?.items.some((i) => i.label === label) ?? false;
</script>

<div class="lesson">
	<div class="controls">
		<SegmentedControl
			label={s.who}
			options={workers.map((w) => ({ value: w, label: s.worker[w] }))}
			bind:value={worker}
		/>
		<SegmentedControl
			label={s.what}
			options={reports.map((r) => ({ value: r, label: s.report[r] }))}
			bind:value={report}
			disabled={worker === 'main'}
		/>
	</div>

	<section aria-labelledby="dl-yours">
		<h3 id="dl-yours">{s.yours}</h3>
		<ContextBar context={p.main.usage} window={p.main.window} {lang} />
		<p class="added">{s.added.replace('{n}', num(lang, p.main.added))}</p>
	</section>

	{#if p.sub}
		<section aria-labelledby="dl-theirs">
			<h3 id="dl-theirs">{s.theirs} ({worker}, <code>{p.sub.model}</code>)</h3>
			<ContextBar context={p.sub.usage} window={p.sub.window} {lang} />
			<p class="label">{s.taskLabel}</p>
			<blockquote>{task[report][lang]}</blockquote>
			<p class="label">{s.search}</p>
			<p><code>{SEARCH}</code></p>
			<p class="label">{s.starts}</p>
			<ul class="starts">
				<li class="yes">{s.start.system}: {s.yes}</li>
				<li class="yes">{s.start.task}: {s.yes}</li>
				<li class:yes={has('CLAUDE.md')}>{s.start.claudeMd}: {has('CLAUDE.md') ? s.yes : s.no}</li>
				<li class:yes={has('git status')}>{s.start.git}: {has('git status') ? s.yes : s.no}</li>
				<li>{s.start.conversation}: {s.never}</li>
			</ul>
		</section>
	{:else}
		<p class="inline"><code>{SEARCH}</code></p>
	{/if}

	<p class="label">{s.answer}</p>
	<blockquote>{answer[lang]}</blockquote>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		display: grid;
		gap: 0.9rem;
	}
	.controls {
		display: grid;
		gap: 0.6rem;
		justify-items: start;
	}
	section {
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface);
	}
	h3 {
		font-size: 0.95rem;
		margin: 0 0 0.5rem;
	}
	h3 code,
	p code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.added {
		margin: 0.4rem 0 0 !important;
		font-weight: 600;
	}
	.label {
		margin: 0.7rem 0 0.2rem !important;
		font-weight: 600;
		font-size: 0.9rem !important;
	}
	section p {
		margin: 0;
	}
	blockquote {
		margin: 0;
		padding: 0.3rem 0.7rem;
		border-left: 3px solid var(--border);
		color: var(--ink-2);
		font-size: 0.92rem;
	}
	.starts {
		margin: 0;
		padding-left: 1.2rem;
		font-size: 0.92rem;
		color: var(--ink-2);
	}
	.starts li.yes {
		color: var(--ink);
	}
	.inline {
		margin: 0;
	}
</style>
