<!--
	The path matcher: one Read or Edit rule, its list and its settings file, against every file of the
	Night Train repo and a few outside it. Matching comes from sim/permissions (pathMatches).
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { expandPath, pathMatches } from '#lib/sim/permissions/paths.ts';
	import { parseRule } from '#lib/sim/permissions/rules.ts';
	import type { Env, RuleKind } from '#lib/sim/permissions/types.ts';
	import { starterFiles } from '#lib/starter/files.ts';
	import { outside, presets } from './examples.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const lang = $derived(currentLang());
	const repoFiles = Object.keys(starterFiles).sort();

	const L = {
		en: {
			presets: 'Try a rule',
			rule: 'Rule',
			kind: 'List',
			source: 'Written in',
			project: 'project settings',
			user: 'user settings',
			repo: 'In the repo (/home/you/sleeper)',
			outside: 'Outside the repo',
			match: 'matches',
			count: '{n} of {total} files match.',
			notPath: 'Write a Read or Edit rule with a path, e.g. Read(.env).',
			negation:
				'A rule starting with ! only carves paths out of the rules before it; alone it matches nothing.'
		},
		de: {
			presets: 'Probier eine Regel',
			rule: 'Regel',
			kind: 'Liste',
			source: 'Steht in',
			project: 'Projekteinstellungen',
			user: 'Benutzereinstellungen',
			repo: 'Im Repo (/home/you/sleeper)',
			outside: 'Außerhalb des Repos',
			match: 'passt',
			count: '{n} von {total} Dateien passen.',
			notPath: 'Schreib eine Read- oder Edit-Regel mit Pfad, z. B. Read(.env).',
			negation:
				'Eine Regel mit ! am Anfang nimmt nur Pfade aus den Regeln davor heraus; allein passt sie auf nichts.'
		}
	};
	const s = $derived(L[lang]);

	let text = $state(presets[0].rule);
	let kind = $state<RuleKind>(presets[0].kind);
	let source = $state<'project' | 'user'>(presets[0].source);

	const rule = $derived(parseRule(text, kind, source));
	const usable = $derived(
		rule !== undefined && (rule.tool === 'Read' || rule.tool === 'Edit') && !!rule.specifier
	);

	function absolute(file: string): string {
		return file.startsWith('//') ? file.slice(1) : expandPath(env, file);
	}
	const matches = (file: string) =>
		usable && pathMatches(rule!.specifier!, kind, source, absolute(file), env);
	const repo = $derived(repoFiles.map((f) => ({ f, hit: matches(f) })));
	const out = $derived(outside.map((f) => ({ f, hit: matches(f) })));
	const n = $derived([...repo, ...out].filter((r) => r.hit).length);

	function pick(p: (typeof presets)[number]) {
		text = p.rule;
		kind = p.kind;
		source = p.source;
	}
	const isPreset = (p: (typeof presets)[number]) =>
		p.rule === text && p.kind === kind && p.source === source;
</script>

<div class="lesson">
	<p class="label">{s.presets}</p>
	<div class="presets">
		{#each presets as p (p.id)}
			<button type="button" class="small" aria-pressed={isPreset(p)} onclick={() => pick(p)}>
				<code>{p.rule}</code>
				{p.kind}{p.source === 'user' ? ` · ${s.user}` : ''}
			</button>
		{/each}
	</div>

	<div class="controls">
		<label class="rule">
			<span>{s.rule}</span>
			<input type="text" bind:value={text} spellcheck="false" />
		</label>
		<SegmentedControl
			label={s.kind}
			options={(['allow', 'ask', 'deny'] as const).map((k) => ({ value: k, label: k }))}
			bind:value={kind}
		/>
		<SegmentedControl
			label={s.source}
			options={[
				{ value: 'project', label: s.project },
				{ value: 'user', label: s.user }
			]}
			bind:value={source}
		/>
	</div>

	<p class="count" role="status">
		{#if !usable}
			{s.notPath}
		{:else if rule?.specifier?.startsWith('!')}
			{s.negation}
		{:else}
			{s.count.replace('{n}', String(n)).replace('{total}', String(repo.length + out.length))}
		{/if}
	</p>

	<div class="lists">
		<div>
			<h3>{s.repo}</h3>
			<ul>
				{#each repo as { f, hit } (f)}
					<li class:hit>
						<code>{f}</code>{#if hit}<span class="chip">{s.match}</span>{/if}
					</li>
				{/each}
			</ul>
		</div>
		<div>
			<h3>{s.outside}</h3>
			<ul>
				{#each out as { f, hit } (f)}
					<li class:hit>
						<code>{f}</code>{#if hit}<span class="chip">{s.match}</span>{/if}
					</li>
				{/each}
			</ul>
		</div>
	</div>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.label {
		font-size: 0.9rem !important;
		margin: 0 0 0.35rem !important;
		color: var(--ink-2);
	}
	.presets {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.presets button {
		font-size: 0.85rem;
	}
	.presets button[aria-pressed='true'] {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
	}
	.controls {
		display: grid;
		gap: 0.6rem;
		margin: 1rem 0 0.5rem;
		overflow-x: auto;
	}
	.rule {
		display: grid;
		gap: 0.3rem;
		font-size: 0.95rem;
	}
	.rule input {
		font-family: var(--mono);
		font-size: 0.9rem;
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
	}
	.count {
		font-size: 0.92rem !important;
		color: var(--ink-2);
		margin: 0.5rem 0 !important;
	}
	.lists {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 0.5rem 1.5rem;
	}
	h3 {
		font-size: 0.95rem;
		margin: 0.5rem 0 0.35rem;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 0.88rem;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.12rem 0.4rem;
		border-left: 3px solid transparent;
	}
	li.hit {
		border-left-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, transparent);
		font-weight: 600;
	}
	li code {
		word-break: break-all;
	}
	.chip {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--accent);
		white-space: nowrap;
		align-self: center;
	}
</style>
