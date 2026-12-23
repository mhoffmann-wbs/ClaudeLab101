<!--
	Imports and rules: edit the repo's CLAUDE.md, your CLAUDE.local.md and the two rules, approve (or
	not) the import from your home directory, then let Claude touch files. The timeline shows what loads
	at launch, what each call adds, what an import pulled in and what was skipped. Every outcome comes
	from sim/memory.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		loadMemory,
		type LoadedMemory,
		type SkipReason,
		type Touch
	} from '#lib/sim/memory/load.ts';
	import { starterVfs } from '#lib/starter/files.ts';
	import { calls, editable, home, repo } from './examples.ts';
	import { sessionVfs } from './session.ts';

	const repoVfs = starterVfs(repo);
	const uid = $props.id();
	const lang = $derived(currentLang());

	const L = {
		en: {
			file: 'File to edit',
			reset: 'Reset the files',
			approve: 'You approved the external imports of this project',
			calls: 'Let Claude make a tool call',
			restart: 'New session',
			timeline: 'What loads, and when',
			launch: 'At launch',
			nothing: 'Nothing new loads.',
			text: 'Text that reaches Claude',
			importedBy: 'imported by {file}',
			skipped: 'Not loaded',
			kind: { project: 'Project', local: 'Local', rule: 'Rule', import: 'Import' } as Record<
				string,
				string
			>,
			reason: {
				externalImport: 'outside the project: waits until you approve its external imports',
				importMissing: 'no such file',
				importTooDeep: 'more than four import hops',
				excluded: 'excluded by claudeMdExcludes',
				agentsShadowed: 'a CLAUDE.md loads instead'
			} satisfies Record<SkipReason, string>
		},
		de: {
			file: 'Datei zum Bearbeiten',
			reset: 'Dateien zurücksetzen',
			approve: 'Du hast die externen Importe dieses Projekts freigegeben',
			calls: 'Lass Claude einen Tool-Aufruf machen',
			restart: 'Neue Sitzung',
			timeline: 'Was lädt, und wann',
			launch: 'Beim Start',
			nothing: 'Es lädt nichts Neues.',
			text: 'Text, der Claude erreicht',
			importedBy: 'importiert von {file}',
			skipped: 'Nicht geladen',
			kind: { project: 'Projekt', local: 'Lokal', rule: 'Regel', import: 'Import' } as Record<
				string,
				string
			>,
			reason: {
				externalImport: 'außerhalb des Projekts: wartet, bis du seine externen Importe freigibst',
				importMissing: 'diese Datei gibt es nicht',
				importTooDeep: 'mehr als vier Import-Schritte',
				excluded: 'durch claudeMdExcludes ausgeschlossen',
				agentsShadowed: 'stattdessen lädt eine CLAUDE.md'
			} satisfies Record<SkipReason, string>
		}
	};
	const s = $derived(L[lang]);

	const names = Object.keys(editable);
	let file = $state(names[0]);
	let edits = $state({ ...editable });
	let approved = $state(false);
	let touched = $state<Touch[]>([]);
	const changed = $derived(names.some((n) => edits[n] !== editable[n]));

	const result = $derived(
		loadMemory(
			sessionVfs(repoVfs, edits),
			{ cwd: repo, home },
			{ touched, externalImportsApproved: approved }
		)
	);
	const groups = $derived([
		{ touch: undefined as Touch | undefined, files: result.loaded.filter((f) => !f.trigger) },
		...touched.map((touch) => ({ touch, files: result.loaded.filter((f) => f.trigger === touch) }))
	]);

	const short = (p: string) => p.replace(`${repo}/`, '').replace(`${home}/`, '~/');
	const callLabel = (c: Touch) => `${c.tool}(${short(c.path)})`;
	const tag = (f: LoadedMemory) => s.kind[f.kind] ?? f.kind;
	const tidy = (text: string) => text.trim().replace(/\n{3,}/g, '\n\n');
</script>

<div class="lesson">
	<div class="files-pick">
		<SegmentedControl
			label={s.file}
			options={names.map((n) => ({ value: n, label: n }))}
			bind:value={file}
		/>
	</div>
	<div class="head">
		<label for="{uid}-text"><code>{file}</code></label>
		<button
			type="button"
			class="small"
			onclick={() => (edits = { ...editable })}
			disabled={!changed}
		>
			{s.reset}
		</button>
	</div>
	<textarea
		id="{uid}-text"
		bind:value={edits[file]}
		rows={Math.max(4, edits[file].split('\n').length)}
		spellcheck="false"></textarea>

	<label class="check">
		<input type="checkbox" bind:checked={approved} />
		{s.approve}
	</label>

	<p class="label">{s.calls}</p>
	<div class="calls">
		{#each calls as c (c.path)}
			<button type="button" onclick={() => (touched = [...touched, { ...c }])}>
				<code>{callLabel(c)}</code>
			</button>
		{/each}
		<button type="button" class="restart" onclick={() => (touched = [])} disabled={!touched.length}>
			{s.restart}
		</button>
	</div>

	<h3>{s.timeline}</h3>
	<ol class="timeline">
		{#each groups as g, i (i)}
			<li>
				<p class="when">
					{#if g.touch}<code>{callLabel(g.touch)}</code>{:else}{s.launch}{/if}
				</p>
				{#if g.files.length}
					<ol class="loaded">
						{#each g.files as f (f.path)}
							<li class={f.kind}>
								<div class="row">
									<code>{short(f.path)}</code>
									<span class="chip">{tag(f)}</span>
									{#if f.importedBy}
										<span class="note">{s.importedBy.replace('{file}', short(f.importedBy))}</span>
									{/if}
								</div>
								<details>
									<summary>{s.text}</summary>
									<pre>{tidy(f.text)}</pre>
								</details>
							</li>
						{/each}
					</ol>
				{:else}
					<p class="none">{s.nothing}</p>
				{/if}
			</li>
		{/each}
	</ol>

	{#if result.skipped.length}
		<h3>{s.skipped}</h3>
		<ul class="skipped">
			{#each result.skipped as k (k.path)}
				<li>
					<code><s>{short(k.path)}</s></code>
					{#if k.importedBy}
						<span class="note">{s.importedBy.replace('{file}', short(k.importedBy))}</span>
					{/if}
					<span class="why">{s.reason[k.reason]}</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.files-pick {
		overflow-x: auto;
		margin-bottom: 0.75rem;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.35rem;
	}
	.head label {
		font-size: 0.9rem;
	}
	.small,
	.calls button {
		font: inherit;
		font-size: 0.85rem;
		padding: 0.25rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		color: var(--ink);
		cursor: pointer;
	}
	.small:disabled,
	.calls button:disabled {
		cursor: default;
		color: var(--muted);
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.86rem;
		line-height: 1.45;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
		resize: vertical;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.75rem;
		font-size: 0.95rem;
	}
	.label {
		font-size: 0.95rem !important;
		margin: 1rem 0 0.4rem !important;
	}
	.calls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.calls button code {
		background: none;
		padding: 0;
	}
	.calls .restart {
		margin-left: auto;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0 0 0 0.9rem;
		border-left: 2px solid var(--border);
		display: grid;
		gap: 0.9rem;
	}
	.when {
		font-weight: 700;
		font-size: 0.92rem !important;
		margin: 0 0 0.35rem !important;
	}
	.none {
		color: var(--ink-2);
		font-size: 0.92rem !important;
		margin: 0 !important;
	}
	.loaded {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.loaded > li {
		--c: var(--series-1);
		border-left: 4px solid var(--c);
		background: color-mix(in srgb, var(--c) 7%, var(--surface));
		border-radius: 0 6px 6px 0;
		padding: 0.45rem 0.75rem;
	}
	.loaded > li.local {
		--c: var(--series-3);
	}
	.loaded > li.rule {
		--c: var(--series-4);
	}
	.loaded > li.import {
		--c: var(--series-5);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.3rem 0.6rem;
	}
	.row code,
	.skipped code {
		word-break: break-all;
	}
	.chip {
		font-size: 0.78rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		color: var(--ink);
		white-space: nowrap;
	}
	.note {
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	details {
		margin-top: 0.3rem;
		font-size: 0.88rem;
	}
	summary {
		cursor: pointer;
		color: var(--ink-2);
	}
	pre {
		margin: 0.4rem 0 0;
		padding: 0.5rem 0.65rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		font-size: 0.82rem;
		white-space: pre-wrap;
	}
	.skipped {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.3rem;
		font-size: 0.9rem;
	}
	.skipped li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.6rem;
		padding: 0.25rem 0;
		border-bottom: 1px solid var(--border);
	}
	.skipped .why {
		flex-basis: 100%;
		color: var(--ink-2);
		font-size: 0.88rem;
	}
</style>
