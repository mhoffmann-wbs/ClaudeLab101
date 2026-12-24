<!--
	The Session Explorer: a scripted Night Train session played through the simulators
	(sim/session/run.ts → Trace) and shown step by step: the transcript up to the step, its caption,
	what happened there (hooks, decision, prompt and your answer, instruction files) and the context
	window. Presets, the setup files, the hook exit codes and your answers change the trace, which
	plays again. `?preset=<id>` opens a preset; it is read in the browser, since the page is
	prerendered.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { caption } from '#lib/explorer/captions.ts';
	import ContextBar from '#lib/explorer/ContextBar.svelte';
	import { allPresets, presetById, reference } from '#lib/explorer/presets.ts';
	import { MODEL, script } from '#lib/explorer/script.ts';
	import StepDetail from '#lib/explorer/StepDetail.svelte';
	import { fill, text } from '#lib/explorer/text.ts';
	import { t } from '#lib/i18n/index.ts';
	import FileEditor from '#lib/lab/FileEditor.svelte';
	import type { FileKey } from '#lib/lab/files.ts';
	import { referenceSetup, type Setup } from '#lib/lab/setup.ts';
	import { labHref } from '#lib/paths.ts';
	import { hookConfig } from '#lib/sim/hooks/config.ts';
	import type { Answer } from '#lib/sim/permissions/prompt.ts';
	import { modes, type Mode } from '#lib/sim/permissions/types.ts';
	import { runSession } from '#lib/sim/session/run.ts';
	import { resolveSettings } from '#lib/sim/settings/resolve.ts';
	import Button from '#lib/ui/Button.svelte';
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const L = $derived(text[lang]);
	const P = $derived(L.player);

	const setupOf = (id: string): Setup => presetById(id)?.setup() ?? referenceSetup();

	let presetId = $state('reference');
	let setup = $state(referenceSetup());
	let answers = $state<Record<string, Answer>>({});
	let file = $state<FileKey>('settings:project');
	let index = $state(0);

	function apply(id: string) {
		const p = presetById(id) ?? reference;
		presetId = p.id;
		setup = p.setup();
		answers = { ...p.answers };
		// Open on the step the preset changes: the compaction itself when that is the change, the
		// call that stopped the turn when the step is never reached.
		const at = p.expect.notMade
			? trace.events.findIndex((e) => e.kind === 'tool' && e.endsTurn)
			: trace.events.findIndex((e) => e.id === p.step) - (p.expect.compactBefore ? 1 : 0);
		index = Math.max(0, at);
	}

	onMount(() => {
		const id = new URL(location.href).searchParams.get('preset');
		if (id && presetById(id)) apply(id);
	});

	const preset = $derived(presetById(presetId) ?? reference);
	const edited = $derived(
		JSON.stringify(setup) !== JSON.stringify(setupOf(presetId)) ||
			JSON.stringify(answers) !== JSON.stringify(preset.answers)
	);

	const trace = $derived(runSession(script, { setup, model: MODEL, answers }));
	const last = $derived(trace.events.length - 1);
	const at = $derived(Math.min(index, last));
	const event = $derived(trace.events[at]);
	const current = $derived(caption(event, trace, setup, lang));
	const shown = $derived(
		trace.events.slice(0, at + 1).map((e, i) => ({ e, i, c: caption(e, trace, setup, lang) }))
	);
	const prompted = $derived(
		trace.events.filter(
			(e): e is Extract<typeof e, { kind: 'tool' }> => e.kind === 'tool' && !!e.prompt
		)
	);

	const hookCommands = $derived.by(() => {
		const cfg = hookConfig(resolveSettings(setup.settings, { trusted: setup.trusted }));
		const all = Object.values(cfg.hooks).flatMap((groups) =>
			(groups ?? []).flatMap((g) => g.hooks.map((h) => h.command))
		);
		return [...new Set(all)];
	});
	const exitOf = (cmd: string) => setup.hookResults[cmd]?.exit ?? 0;
	const setExit = (cmd: string, exit: number) =>
		(setup.hookResults[cmd] = { ...(setup.hookResults[cmd] ?? {}), exit });

	const go = (i: number) => (index = Math.max(0, Math.min(last, i)));
	const kindMark = {
		start: '▶',
		prompt: '›',
		tool: '⏺',
		say: '●',
		queued: '›',
		compact: '⟳',
		stop: '■'
	};
</script>

<PageMeta
	title={`${t(lang, 'nav.explorer')} – ClaudeLab101`}
	description={t(lang, 'home.explorer')}
	{lang}
/>

<div class="explorer">
	<header>
		<h1>{t(lang, 'nav.explorer')}</h1>
		<p class="lead">{L.intro}</p>
	</header>

	<section class="panel" aria-labelledby="ex-setup">
		<h2 id="ex-setup">{L.setup}</h2>
		<SegmentedControl
			label={L.presets}
			options={allPresets.map((c) => ({ value: c.id, label: c.title[lang] }))}
			bind:value={() => presetId, (id) => apply(id)}
		/>
		<div class="notice">
			<h3>{L.notice}</h3>
			<p>{preset.notice[lang]}</p>
			{#if preset.lab}
				<p><a href={labHref(lang, preset.lab)}>{L.openInLab}</a></p>
			{/if}
		</div>
		<div class="controls">
			<label class="check">
				<input type="checkbox" bind:checked={setup.trusted} />
				{L.trusted}
			</label>
			<label class="mode">
				<span>{L.modeFlag}</span>
				<select
					bind:value={
						() => setup.mode ?? '', (v: string) => (setup.mode = v ? (v as Mode) : undefined)
					}
				>
					<option value="">{L.noFlag}</option>
					{#each modes as m (m)}<option value={m}>{m}</option>{/each}
				</select>
			</label>
			{#if edited}
				<span class="edited">{L.edited}</span>
				<Button onclick={() => apply(presetId)}>{L.reset}</Button>
			{/if}
		</div>
		<details>
			<summary>{L.files}</summary>
			<FileEditor bind:setup bind:selected={file} />
			{#if hookCommands.length}
				<ul class="hooks">
					{#each hookCommands as cmd (cmd)}
						<li>
							<label>
								<code>{cmd}</code>
								<select
									value={exitOf(cmd)}
									onchange={(e) => setExit(cmd, Number(e.currentTarget.value))}
								>
									{#each [0, 1, 2] as const as code (code)}
										<option value={code}>{fill(L.detail.exit, { exit: code })}</option>
									{/each}
								</select>
							</label>
						</li>
					{/each}
				</ul>
			{/if}
		</details>
	</section>

	<section class="panel" aria-labelledby="ex-session">
		<h2 id="ex-session">{L.transcript}</h2>
		<div class="bar" role="group" aria-label={P.label}>
			<Button onclick={() => go(0)} disabled={at === 0} aria-label={P.first}>⏮</Button>
			<Button onclick={() => go(at - 1)} disabled={at === 0} aria-label={P.prev}>◀</Button>
			<div class="body" aria-live="polite">
				<p class="where">{fill(P.step, { i: at + 1, n: last + 1 })} · <b>{current.title}</b></p>
				<p class="text">{current.text}</p>
			</div>
			{#if at === last}
				<Button onclick={() => go(0)}>↺ {P.replay}</Button>
			{:else}
				<Button variant="primary" onclick={() => go(at + 1)} aria-label={P.next}>▶</Button>
			{/if}
			<Button onclick={() => go(last)} disabled={at === last} aria-label={P.last}>⏭</Button>
		</div>

		<div class="cols">
			<ol class="transcript">
				{#each shown as { e, i, c } (i)}
					<li class="{e.kind} {c.tone ?? ''}" class:current={i === at}>
						<button
							type="button"
							aria-current={i === at ? 'step' : undefined}
							onclick={() => go(i)}
						>
							<span class="mark" aria-hidden="true">{kindMark[e.kind]}</span>
							{#if e.kind === 'tool'}
								<code>{c.title}</code>
								<span class="chip">{L.status[e.status]}</span>
							{:else if e.kind === 'prompt' || e.kind === 'say'}
								<span class="line">{c.text}</span>
							{:else}
								<span class="line">{c.title}</span>
							{/if}
						</button>
					</li>
				{/each}
			</ol>
			<div class="side">
				<h3>{L.context.title}</h3>
				<ContextBar context={event.context} window={trace.window} {lang} />
				<h3>{L.detail.title}</h3>
				<StepDetail {event} {setup} {lang} />
			</div>
		</div>
	</section>

	<section class="panel" aria-labelledby="ex-answers">
		<h2 id="ex-answers">{L.answers}</h2>
		<p class="muted">{L.answersNote}</p>
		{#if prompted.length}
			<ul class="answerlist">
				{#each prompted as e (e.id)}
					<li>
						<label>
							<code>{caption(e, trace, setup, lang).title}</code>
							<select
								value={e.answer}
								onchange={(ev) =>
									(answers = { ...answers, [e.id]: ev.currentTarget.value as Answer })}
							>
								{#each e.prompt!.answers as a (a)}
									<option value={a}>{L.answer[a]}</option>
								{/each}
							</select>
						</label>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">{L.noPrompts}</p>
		{/if}
	</section>
</div>

<style>
	.explorer {
		display: grid;
		gap: 1.25rem;
		max-width: 1200px;
	}
	h1 {
		margin: 0 0 0.25rem;
	}
	.lead {
		font-size: 1.05rem;
		color: var(--ink-2);
		margin: 0;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.25rem;
	}
	h3 {
		font-size: 1rem;
		margin: 1rem 0 0.4rem;
	}
	.side h3:first-child {
		margin-top: 0;
	}
	.muted {
		color: var(--ink-2);
		font-size: 0.92rem;
		margin: 0.25rem 0 0.5rem;
	}
	.notice {
		margin-top: 0.75rem;
		padding: 0.5rem 0.75rem;
		border-left: 4px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
	}
	.notice h3 {
		margin: 0;
		font-size: 0.85rem;
	}
	.notice p {
		margin: 0.2rem 0 0;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.5rem;
		align-items: center;
		margin-top: 0.75rem;
		font-size: 0.95rem;
	}
	.check,
	.mode {
		display: flex;
		gap: 0.4rem 0.5rem;
		align-items: center;
		flex-wrap: wrap;
	}
	select {
		font: inherit;
		font-size: 0.9rem;
		padding: 0.3rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
	}
	.edited {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--ink-2);
	}
	details {
		margin-top: 0.9rem;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
		margin-bottom: 0.5rem;
	}
	.hooks,
	.answerlist {
		list-style: none;
		padding: 0;
		margin: 0.75rem 0 0;
		display: grid;
		gap: 0.4rem;
	}
	.hooks label,
	.answerlist label {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
	}
	code {
		overflow-wrap: anywhere;
		font-size: 0.85rem;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.6rem 0.75rem;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: var(--radius);
	}
	.body {
		flex: 1;
		min-width: 0;
	}
	.body p {
		margin: 0;
	}
	.where {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.where b {
		color: var(--ink);
	}
	.text {
		font-size: 0.95rem;
	}
	@media (max-width: 600px) {
		.bar {
			flex-wrap: wrap;
		}
		.body {
			flex-basis: 100%;
			order: -1;
		}
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
		margin-top: 1rem;
	}
	@media (max-width: 900px) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.transcript {
		list-style: none;
		padding: 0.5rem;
		margin: 0;
		display: grid;
		gap: 2px;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		font-size: 0.9rem;
	}
	.transcript li {
		--c: var(--muted);
	}
	.transcript .good {
		--c: var(--good);
	}
	.transcript .ask {
		--c: var(--series-2);
	}
	.transcript .critical {
		--c: var(--critical);
	}
	.transcript button {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		width: 100%;
		text-align: left;
		padding: 0.3rem 0.5rem;
		border: 1px solid transparent;
		border-radius: 6px;
		background: none;
		color: var(--ink);
		cursor: pointer;
		font: inherit;
	}
	.transcript button:hover {
		border-color: var(--border);
	}
	.transcript .current button {
		border-color: var(--accent);
		background: var(--surface);
	}
	.transcript .prompt button {
		font-weight: 600;
	}
	.transcript .tool .mark {
		color: var(--c);
	}
	.transcript .compact,
	.transcript .stop,
	.transcript .start {
		color: var(--ink-2);
	}
	.mark {
		flex: none;
		width: 1rem;
		text-align: center;
	}
	.line {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.transcript code {
		flex: 1;
		min-width: 0;
		background: none;
		box-shadow: none;
		padding: 0;
	}
	@media (min-width: 901px) {
		.side {
			position: sticky;
			top: 1rem;
		}
	}
	.chip {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		background: color-mix(in srgb, var(--c) 14%, var(--surface));
		white-space: nowrap;
	}
</style>
