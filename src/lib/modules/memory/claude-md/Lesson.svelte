<!--
	A session's instruction files over time: pick where Claude Code starts, then let Claude read or write
	files. The timeline shows what loads at launch, what each call adds, and the text that reaches
	Claude (HTML comments removed). Every outcome comes from sim/memory.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { loadMemory, type LoadedMemory, type Touch } from '#lib/sim/memory/load.ts';
	import { starterVfs } from '#lib/starter/files.ts';
	import { calls, home, repo, starts } from './examples.ts';
	import { sessionVfs } from './session.ts';

	const vfs = sessionVfs(starterVfs(repo));
	const lang = $derived(currentLang());

	const L = {
		en: {
			start: 'Start Claude Code in',
			calls: 'Let Claude make a tool call',
			reset: 'New session',
			timeline: 'What loads, and when',
			launch: 'At launch',
			nothing: 'Nothing new loads.',
			kind: { user: 'User', project: 'Project', local: 'Local' } as Record<string, string>,
			shared: {
				user: 'only you, every project',
				project: 'everyone who clones the repo',
				local: 'only you, this project'
			} as Record<string, string>
		},
		de: {
			start: 'Claude Code starten in',
			calls: 'Lass Claude einen Tool-Aufruf machen',
			reset: 'Neue Sitzung',
			timeline: 'Was lädt, und wann',
			launch: 'Beim Start',
			nothing: 'Es lädt nichts Neues.',
			kind: { user: 'Benutzer', project: 'Projekt', local: 'Lokal' } as Record<string, string>,
			shared: {
				user: 'nur du, jedes Projekt',
				project: 'alle, die das Repo klonen',
				local: 'nur du, dieses Projekt'
			} as Record<string, string>
		}
	};
	const s = $derived(L[lang]);

	let cwd = $state<string>(repo);
	let touched = $state<Touch[]>([]);

	const result = $derived(loadMemory(vfs, { cwd, home }, { touched }));
	/** The launch group, then one group per call, each with the files it loaded. */
	const groups = $derived([
		{ touch: undefined as Touch | undefined, files: result.loaded.filter((f) => !f.trigger) },
		...touched.map((touch) => ({
			touch,
			files: result.loaded.filter((f) => f.trigger === touch)
		}))
	]);

	const short = (p: string) => p.replace(`${home}/`, '~/');
	const rel = (p: string) => p.replace(`${repo}/`, '');
	const callLabel = (c: Touch) => `${c.tool}(${rel(c.path)})`;

	function restart(dir: string) {
		cwd = dir;
		touched = [];
	}
	const tag = (f: LoadedMemory) => s.kind[f.kind] ?? f.kind;
</script>

<div class="lesson">
	<div class="start">
		<SegmentedControl
			label={s.start}
			options={starts.map((d) => ({ value: d, label: `${short(d)}/` }))}
			bind:value={() => cwd, restart}
		/>
	</div>

	<p class="label">{s.calls}</p>
	<div class="calls">
		{#each calls as c (c.path)}
			<button type="button" onclick={() => (touched = [...touched, { ...c }])}>
				<code>{callLabel(c)}</code>
			</button>
		{/each}
		<button type="button" class="reset" onclick={() => restart(cwd)} disabled={!touched.length}>
			{s.reset}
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
					<ol class="files">
						{#each g.files as f (f.path)}
							<li class={f.kind}>
								<div class="row">
									<code>{short(f.path)}</code>
									<span class="chip">{tag(f)}</span>
									{#if s.shared[f.kind]}<span class="who">{s.shared[f.kind]}</span>{/if}
								</div>
								<pre>{f.text.trim().replace(/\n{3,}/g, '\n\n')}</pre>
							</li>
						{/each}
					</ol>
				{:else}
					<p class="none">{s.nothing}</p>
				{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.start {
		overflow-x: auto;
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
	.calls button code {
		background: none;
		padding: 0;
	}
	.calls .reset {
		margin-left: auto;
	}
	.calls button:disabled {
		cursor: default;
		color: var(--muted);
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
	.files {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.files > li {
		--c: var(--series-1);
		border-left: 4px solid var(--c);
		background: color-mix(in srgb, var(--c) 7%, var(--surface));
		border-radius: 0 6px 6px 0;
		padding: 0.45rem 0.75rem;
	}
	.files > li.user {
		--c: var(--series-7);
	}
	.files > li.local {
		--c: var(--series-3);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.3rem 0.6rem;
	}
	.row code {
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
	.who {
		font-size: 0.85rem;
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
		overflow-x: auto;
	}
</style>
