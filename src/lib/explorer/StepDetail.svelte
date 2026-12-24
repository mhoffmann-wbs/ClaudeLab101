<!--
	What happened at one step of the session: the hooks of its event (which run with their exit code,
	which are skipped and why, what they tell Claude or you), for a tool call the decision and its
	reason, the prompt with your answer and what it does, and the instruction files that load.
	Renders one trace event only (sim/session/run.ts).
-->
<script lang="ts">
	import en from '#lib/i18n/en.ts';
	import de from '#lib/i18n/de.ts';
	import type { Lang } from '#lib/i18n/langs.ts';
	import { shortPath } from '#lib/lab/files.ts';
	import type { Setup } from '#lib/lab/setup.ts';
	import type { HookRun, TraceEvent } from '#lib/sim/session/run.ts';
	import { levelFile } from '#lib/sim/settings/resolve.ts';
	import { reasonText } from './captions.ts';
	import { fill, text } from './text.ts';

	let {
		event,
		setup,
		lang
	}: { event: TraceEvent; setup: Pick<Setup, 'cwd' | 'home'>; lang: Lang } = $props();
	const L = $derived(text[lang]);
	const D = $derived(L.detail);
	const shared = $derived(lang === 'de' ? de : en);
	const short = (p: string) => shortPath(setup, p);

	const hookRuns = $derived.by((): [string, HookRun][] => {
		const e = event;
		switch (e.kind) {
			case 'start':
				return [['SessionStart', e.hooks]];
			case 'prompt':
				return [['UserPromptSubmit', e.hooks]];
			case 'tool':
				return [
					['PreToolUse', e.pre],
					...(e.post ? [[e.post.effect.event, e.post] as [string, HookRun]] : [])
				];
			case 'compact':
				return [['SessionStart (compact)', e.hooks]];
			case 'stop':
				return e.hooks ? [['Stop', e.hooks]] : [];
			default:
				return [];
		}
	});
	const memory = $derived(event.kind === 'start' || event.kind === 'tool' ? event.memory : []);
	const tool = $derived(event.kind === 'tool' ? event : undefined);
	const decision = $derived(
		tool
			? tool.status === 'canceled'
				? tool.outcome.decision
				: { ran: 'allow', approved: 'ask', denied: 'deny', refused: 'deny' }[tool.status]
			: undefined
	);
	const skipWhy = (reason: string, toolName: string) =>
		fill(shared[`lab.hookSkip.${reason}` as keyof typeof en], { tool: toolName });
	const toolName = $derived(tool?.call.tool ?? '');
	const dropped = $derived(
		event.kind === 'compact' ? event.dropped.filter((l) => l.startsWith('/')) : []
	);
</script>

<div class="detail">
	{#if tool}
		<p class="decision {decision}">
			<span class="chip">{L.status[tool.status]}</span>
			{#if !tool.sessionApproved}{reasonText(tool, lang)}{/if}
			{#if tool.outcome.rule}
				<small>({levelFile[tool.outcome.rule.source]})</small>
			{/if}
		</p>
		{#if tool.prompt}
			<h4>{D.prompt}</h4>
			<ul class="answers">
				{#each tool.prompt.answers as a (a)}
					<li class:yours={a === tool.answer}>
						{L.answer[a]}{#if a === 'yesSave' && tool.prompt.saves.length}: <code>
								{tool.prompt.saves.join(', ')}
							</code>{/if}
						{#if a === tool.answer}<b>← {D.yourAnswer}</b>{/if}
					</li>
				{/each}
			</ul>
			{#if tool.answerNotOffered}
				<p class="note">{fill(D.notOffered, { answer: L.answer[tool.answerNotOffered] })}</p>
			{/if}
			{#if tool.saved.length}
				<p class="note">{fill(D.saved, { rules: tool.saved.join(', ') })}</p>
			{/if}
		{/if}
	{/if}

	{#each hookRuns as [name, run] (name)}
		<h4>{fill(D.hooks, { event: name })}</h4>
		{#if run.selection.runs.length || run.selection.skipped.length}
			<ul class="hooks">
				{#each run.selection.runs as s, i (i)}
					<li>
						<code>{s.handler.command}</code>
						<span class="tag">{D.runs} · {fill(D.exit, { exit: run.results[i]?.exit ?? 0 })}</span>
					</li>
				{/each}
				{#each run.selection.skipped as s, i (i)}
					<li class="skipped">
						<code>{s.handler.command}</code>
						<span class="tag">{fill(D.skipped, { why: skipWhy(s.reason, toolName) })}</span>
					</li>
				{/each}
			</ul>
			{#each [...run.effect.reasons, ...run.effect.context] as said, i (i)}
				<p class="said">{fill(D.hookSays, { text: said })}</p>
			{/each}
			{#each run.effect.userMessages as said, i (i)}
				<p class="said">{fill(D.youSee, { text: said })}</p>
			{/each}
		{:else}
			<p class="muted">{D.noHooks}</p>
		{/if}
	{/each}

	{#if memory.length}
		<h4>{D.memory}</h4>
		<ul class="files">
			{#each memory as m (m.path)}<li><code>{short(m.path)}</code></li>{/each}
		</ul>
	{/if}
	{#if dropped.length}
		<h4>{L.cap.compactTitle}</h4>
		<ul class="files">
			{#each dropped as p (p)}<li><code><s>{short(p)}</s></code></li>{/each}
		</ul>
	{/if}
	<p class="muted mode">{fill(D.mode, { mode: event.mode })}</p>
</div>

<style>
	.detail {
		font-size: 0.92rem;
	}
	h4 {
		font-size: 0.85rem;
		margin: 0.9rem 0 0.3rem;
		color: var(--ink-2);
	}
	.decision {
		--c: var(--muted);
		margin: 0;
		padding: 0.45rem 0.6rem;
		border-left: 4px solid var(--c);
		border-radius: 0 6px 6px 0;
		background: color-mix(in srgb, var(--c) 8%, var(--surface));
	}
	.decision.allow {
		--c: var(--good);
	}
	.decision.ask {
		--c: var(--series-2);
	}
	.decision.deny {
		--c: var(--critical);
	}
	.chip {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		margin-right: 0.35rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		background: color-mix(in srgb, var(--c) 14%, var(--surface));
		white-space: nowrap;
	}
	small {
		color: var(--ink-2);
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 3px;
	}
	.answers li {
		padding: 0.15rem 0.5rem;
		border-radius: 4px;
	}
	.answers li.yours {
		background: color-mix(in srgb, var(--series-2) 14%, var(--surface));
		border-left: 3px solid var(--series-2);
	}
	.answers b {
		font-size: 0.8rem;
		margin-left: 0.4rem;
	}
	.hooks li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.6rem;
		align-items: baseline;
	}
	.hooks li.skipped code {
		color: var(--ink-2);
	}
	code {
		font-size: 0.82rem;
		overflow-wrap: anywhere;
	}
	.tag {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.said {
		margin: 0.3rem 0 0;
		padding: 0.3rem 0.5rem;
		background: var(--surface-2);
		border-radius: 6px;
		font-size: 0.88rem;
	}
	.note,
	.muted {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
	.mode {
		margin-top: 0.9rem;
	}
</style>
