<!--
	The Config Lab: a .claude/ setup for the sleeper repo (presets, trust, mode flag, the files, what
	each hook returns), Night Train calls fired at it, and the "why" panel for the one you pick.
	Everything comes from lib/lab (runScenario over the simulators). `?preset=<id>` opens a preset;
	it is read in the browser, since the page is prerendered.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '#lib/i18n/index.ts';
	import FileEditor from '#lib/lab/FileEditor.svelte';
	import type { FileKey } from '#lib/lab/files.ts';
	import { presetById, presets, reference } from '#lib/lab/presets.ts';
	import { runScenario } from '#lib/lab/run.ts';
	import { hookConfig } from '#lib/sim/hooks/config.ts';
	import { scenarios } from '#lib/lab/scenarios.ts';
	import { referenceSetup, type Setup } from '#lib/lab/setup.ts';
	import { text } from '#lib/lab/text.ts';
	import WhyPanel from '#lib/lab/WhyPanel.svelte';
	import { callLabel, parseCall } from '#lib/sim/permissions/call.ts';
	import { modes, type Mode } from '#lib/sim/permissions/types.ts';
	import { resolveSettings } from '#lib/sim/settings/resolve.ts';
	import Button from '#lib/ui/Button.svelte';
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const L = $derived(text[lang]);

	const choices = [reference, ...presets];
	const setupOf = (id: string): Setup => presetById(id)?.setup() ?? referenceSetup();

	let presetId = $state('reference');
	let setup = $state(referenceSetup());
	let file = $state<FileKey>('settings:project');
	/** A scenario id, or 'own' for the call you type. */
	let selected = $state('readFares');
	let own = $state('');

	function apply(id: string) {
		presetId = id;
		setup = setupOf(id);
		const p = presetById(id);
		selected = p?.scenario ?? 'readFares';
		file = p?.changes[0] ? `settings:${p.changes[0]}` : 'settings:project';
	}

	onMount(() => {
		const id = new URL(location.href).searchParams.get('preset');
		if (id && presetById(id)) apply(id);
	});

	const preset = $derived(choices.find((c) => c.id === presetId) ?? reference);
	const baseline = $derived(JSON.stringify(setupOf(presetId)));
	const edited = $derived(JSON.stringify(setup) !== baseline);

	const records = $derived(scenarios.map((s) => ({ id: s.id, r: runScenario(setup, s.call) })));
	const ownCall = $derived(parseCall(own, { cwd: setup.cwd, home: setup.home }));
	const ownRecord = $derived(ownCall ? runScenario(setup, ownCall) : undefined);
	const current = $derived(
		(selected === 'own' ? ownRecord : records.find((x) => x.id === selected)?.r) ?? records[0].r
	);

	const hookCommands = $derived.by(() => {
		const cfg = hookConfig(resolveSettings(setup.settings, { trusted: setup.trusted }));
		return [...new Set((cfg.hooks.PreToolUse ?? []).flatMap((g) => g.hooks.map((h) => h.command)))];
	});
	const exitOf = (cmd: string) => setup.hookResults[cmd]?.exit ?? 0;
	const setExit = (cmd: string, exit: number) =>
		(setup.hookResults[cmd] = { ...(setup.hookResults[cmd] ?? {}), exit });
</script>

<PageMeta title={`${t(lang, 'nav.lab')} – ClaudeLab101`} description={t(lang, 'home.lab')} {lang} />

<div class="lab">
	<header>
		<h1>{t(lang, 'nav.lab')}</h1>
		<p class="lead">{t(lang, 'home.lab')}</p>
	</header>

	<section class="panel" aria-labelledby="lab-setup">
		<h2 id="lab-setup">{L.setup}</h2>
		<SegmentedControl
			label={L.presets}
			options={choices.map((c) => ({ value: c.id, label: c.title[lang] }))}
			bind:value={() => presetId, (id) => apply(id)}
		/>
		<div class="notice">
			<h3>{L.notice}</h3>
			<p>{preset.notice[lang]}</p>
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
	</section>

	<section class="panel" aria-labelledby="lab-files">
		<h2 id="lab-files">{L.files}</h2>
		<FileEditor bind:setup bind:selected={file} />
		<h3>{L.hooks}</h3>
		<p class="muted">{L.hooksNote}</p>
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
									<option value={code}>{L.exit[code]}</option>
								{/each}
							</select>
						</label>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">{L.noHooks}</p>
		{/if}
	</section>

	<section class="panel" aria-labelledby="lab-calls">
		<h2 id="lab-calls">{L.calls}</h2>
		<p class="muted">{L.callsNote}</p>
		<div class="calls">
			<div>
				<ul class="list">
					{#each records as { id, r } (id)}
						<li class={r.decision}>
							<button type="button" aria-pressed={selected === id} onclick={() => (selected = id)}>
								<code>{callLabel(r.call)}</code>
								<span class="chip">{t(lang, `perm.${r.decision}`)}</span>
							</button>
						</li>
					{/each}
					{#if ownRecord}
						<li class={ownRecord.decision}>
							<button
								type="button"
								aria-pressed={selected === 'own'}
								onclick={() => (selected = 'own')}
							>
								<code>{callLabel(ownRecord.call)}</code>
								<span class="chip">{t(lang, `perm.${ownRecord.decision}`)}</span>
							</button>
						</li>
					{/if}
				</ul>
				<label class="own">
					<span>{L.own}</span>
					<input
						type="text"
						bind:value={own}
						oninput={() => (selected = 'own')}
						placeholder={L.ownPlaceholder}
						spellcheck="false"
					/>
					<small>{L.ownHint}</small>
				</label>
			</div>
			<div>
				<h3 class="visually-hidden">{L.why}</h3>
				<WhyPanel record={current} {setup} />
			</div>
		</div>
	</section>
</div>

<style>
	.lab {
		display: grid;
		gap: 1.25rem;
		max-width: 1200px;
	}
	h1 {
		margin: 0 0 0.25rem;
	}
	.lead {
		font-size: 1.1rem;
		color: var(--ink-2);
		margin: 0;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.25rem;
	}
	h3 {
		font-size: 1rem;
		margin: 1rem 0 0.25rem;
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
	.check {
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}
	.mode {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
	}
	select,
	input[type='text'] {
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
	.hooks {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.hooks label {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
	}
	.hooks code {
		overflow-wrap: anywhere;
		font-size: 0.85rem;
	}
	.calls {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		gap: 1rem;
		align-items: start;
	}
	@media (max-width: 900px) {
		.calls {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 4px;
	}
	.list li {
		--c: var(--muted);
	}
	.list .allow {
		--c: var(--good);
	}
	.list .ask {
		--c: var(--series-2);
	}
	.list .deny {
		--c: var(--critical);
	}
	.list button {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		width: 100%;
		text-align: left;
		padding: 0.35rem 0.6rem;
		border: 1px solid transparent;
		border-left: 4px solid var(--c);
		border-radius: 0 6px 6px 0;
		background: color-mix(in srgb, var(--c) 7%, var(--surface));
		color: var(--ink);
		cursor: pointer;
	}
	.list button:hover {
		border-color: var(--border);
		border-left-color: var(--c);
	}
	.list button[aria-pressed='true'] {
		border-color: var(--accent);
		border-left-color: var(--c);
		background: color-mix(in srgb, var(--c) 16%, var(--surface));
	}
	.list code {
		overflow-wrap: anywhere;
		font-size: 0.85rem;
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
	.own {
		display: grid;
		gap: 0.3rem;
		margin-top: 1rem;
		font-size: 0.95rem;
	}
	.own input {
		font-family: var(--mono);
	}
	.own small {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
</style>
