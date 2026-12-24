<!--
	The Config Lab's file editor: pick a settings level or an instruction file, edit it in CodeMirror
	(loaded on mount; a plain listing until then). Under a settings file it shows what the resolver
	ignored in it, so broken JSON reads as "skipped" instead of breaking the page.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { currentLang, t } from '#lib/i18n/index.ts';
	import type { FileEditor } from '#lib/editor/codemirror.ts';
	import { resolveSettings, type Ignored } from '#lib/sim/settings/resolve.ts';
	import { labFiles, writeFile, type FileKey, type LabFile } from './files.ts';
	import type { Setup } from './setup.ts';

	let {
		setup = $bindable(),
		selected = $bindable('settings:project')
	}: {
		setup: Setup;
		/** The open file. */
		selected?: FileKey;
	} = $props();

	const uid = $props.id();
	const lang = $derived(currentLang());
	const L = {
		en: {
			files: 'Files',
			settings: 'Settings, highest precedence first',
			memory: 'Instructions',
			other: 'Skills and agents',
			noFile: 'no file',
			noFileHint: 'No file at this level. Write JSON here to create one.',
			editing: 'Editing {file}',
			label: 'Text of {file}',
			ignored: 'Ignored in this file',
			hasIgnored: '(something in it is ignored)',
			brokenDetail: 'The parser says:'
		},
		de: {
			files: 'Dateien',
			settings: 'Einstellungen, höchster Rang zuerst',
			memory: 'Anweisungen',
			other: 'Skills und Agenten',
			noFile: 'keine Datei',
			noFileHint: 'Keine Datei auf dieser Ebene. Schreib hier JSON, um eine anzulegen.',
			editing: 'Du bearbeitest {file}',
			label: 'Text von {file}',
			ignored: 'In dieser Datei ignoriert',
			hasIgnored: '(etwas darin wird ignoriert)',
			brokenDetail: 'Der Parser meldet:'
		}
	};
	const s = $derived(L[lang]);

	const files = $derived(labFiles(setup));
	/** The file groups with their headings, those with no file left out. */
	const groups = $derived(
		(['settings', 'memory', 'other'] as const)
			.filter((g) => files.some((f) => f.group === g))
			.map((g) => [g, s[g]] as const)
	);
	const file = $derived(files.find((f) => f.key === selected) ?? files[0]);
	const resolved = $derived(resolveSettings(setup.settings, { trusted: setup.trusted }));
	const ignoredIn = (f: LabFile): Ignored[] =>
		f.level ? resolved.ignored.filter((i) => i.source === f.level) : [];
	const ignored = $derived(ignoredIn(file));

	const title = (f: LabFile) =>
		f.level ? `${f.name} (${t(lang, `settings.level.${f.level}`)})` : f.name;
	const opened = (f: LabFile) => ({
		text: f.text,
		language: f.language,
		label: s.label.replace('{file}', f.name),
		placeholder: f.level ? s.noFileHint : undefined
	});

	let host: HTMLDivElement;
	let editor = $state<FileEditor | null>(null);

	onMount(() => {
		let destroyed = false;
		import('#lib/editor/codemirror.ts').then(({ createFileEditor }) => {
			if (destroyed) return;
			editor = createFileEditor({
				parent: host,
				...untrack(() => opened(file)),
				onChange: (text) =>
					writeFile(
						setup,
						untrack(() => file.key),
						text
					)
			});
		});
		return () => {
			destroyed = true;
			editor?.destroy();
		};
	});

	// Another file picked: open it with its own history.
	let openKey = $state<FileKey | null>(null);
	$effect(() => {
		const f = file;
		const ed = editor;
		if (!ed) return;
		untrack(() => {
			if (openKey !== f.key) {
				ed.open(opened(f));
				openKey = f.key;
			}
		});
	});
	// The setup changed from outside (a preset, a reset): follow it.
	$effect(() => {
		const text = file.text;
		untrack(() => {
			if (openKey === file.key) editor?.setText(text);
		});
	});

	const ignoredText = (i: Ignored) =>
		(i.value !== undefined && i.path
			? `${i.path}: ${JSON.stringify(i.value)} — `
			: i.path
				? `${i.path} — `
				: '') + t(lang, `settings.ignored.${i.reason}`);
</script>

<div class="fe">
	<nav class="picker" aria-label={s.files}>
		{#each groups as [group, heading] (group)}
			<p class="group" id="{uid}-{group}">{heading}</p>
			<ul aria-labelledby="{uid}-{group}">
				{#each files.filter((f) => f.group === group) as f (f.key)}
					{@const empty = f.level !== undefined && f.text.trim() === ''}
					<li>
						<button
							type="button"
							aria-current={f.key === file.key ? 'true' : undefined}
							onclick={() => (selected = f.key)}
						>
							<code>{f.name}</code>
							{#if f.level}<span class="lvl">{t(lang, `settings.level.${f.level}`)}</span>{/if}
							{#if empty}<span class="note">{s.noFile}</span>{/if}
							{#if ignoredIn(f).length}<span class="warn">
									<span aria-hidden="true">!</span><span class="visually-hidden">
										{s.hasIgnored}
									</span>
								</span>{/if}
						</button>
					</li>
				{/each}
			</ul>
		{/each}
	</nav>

	<div class="main">
		<p class="current" aria-live="polite">{s.editing.replace('{file}', title(file))}</p>
		<div class="editor">
			{#if !editor}<pre class="fallback">{file.text}</pre>{/if}
			<div bind:this={host}></div>
		</div>
		{#if ignored.length}
			<div class="ignored" role="status">
				<strong>{s.ignored}</strong>
				<ul>
					{#each ignored as i, n (n)}
						<li>
							{ignoredText(i)}
							{#if i.detail}<br /><span class="detail">
									{s.brokenDetail} <code>{i.detail}</code>
								</span>{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
</div>

<style>
	.fe {
		display: grid;
		grid-template-columns: minmax(12rem, 16rem) minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}
	@media (max-width: 720px) {
		.fe {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.group {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--muted);
		margin: 0.25rem 0 0.4rem;
	}
	ul {
		list-style: none;
		margin: 0 0 0.75rem;
		padding: 0;
	}
	.picker button {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.15rem 0.5rem;
		width: 100%;
		text-align: left;
		background: none;
		border: 1px solid transparent;
		border-radius: 6px;
		padding: 0.3rem 0.5rem;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}
	.picker button:hover {
		background: var(--surface-2);
	}
	.picker button[aria-current='true'] {
		background: var(--surface-2);
		border-color: var(--accent);
	}
	.picker code {
		font-size: 0.82rem;
		overflow-wrap: anywhere;
	}
	.lvl,
	.note {
		font-size: 0.75rem;
		color: var(--muted);
	}
	.warn {
		margin-left: auto;
		font-weight: 700;
		color: var(--critical);
	}
	.current {
		margin: 0 0 0.4rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.editor {
		border: 1px solid var(--border);
		border-radius: 6px;
		overflow: hidden;
		min-height: 16rem;
	}
	.editor :global(.cm-editor) {
		min-height: 16rem;
	}
	.fallback {
		margin: 0;
		padding: 0.5rem 0.75rem;
		font: 0.88rem var(--mono);
		white-space: pre-wrap;
	}
	.ignored {
		margin-top: 0.6rem;
		padding: 0.5rem 0.75rem;
		border-left: 3px solid var(--critical);
		background: color-mix(in srgb, var(--critical) 8%, transparent);
		border-radius: 0 6px 6px 0;
		font-size: 0.88rem;
	}
	.ignored ul {
		margin: 0.25rem 0 0;
	}
	.detail {
		color: var(--muted);
	}
</style>
