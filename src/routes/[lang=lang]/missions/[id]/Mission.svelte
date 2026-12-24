<!--
	One mission: story, goals checked live against your files, the Config Lab's file editor, hints,
	the solution per file, restart. Every goal state comes from lib/missions/check.ts (the
	simulators); the page only words it.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import RichText from '#lib/ui/RichText.svelte';
	import { t, type Lang, type MessageKey } from '#lib/i18n/index.ts';
	import FileEditor from '#lib/lab/FileEditor.svelte';
	import { labFiles, shortPath, writeFile, type FileKey } from '#lib/lab/files.ts';
	import { checkGoals, type GoalState } from '#lib/missions/check.ts';
	import { progress } from '#lib/missions/progress.svelte.ts';
	import type { Goal, Mission } from '#lib/missions/types.ts';
	import { missionHref, missionsHref } from '#lib/paths.ts';
	import { levelFile } from '#lib/sim/settings/resolve.ts';

	let { mission, next, lang }: { mission: Mission; next?: Mission; lang: Lang } = $props();

	// The mission page is keyed by mission id, so its start setup is read once.
	// svelte-ignore state_referenced_locally
	let setup = $state(mission.start());
	// svelte-ignore state_referenced_locally
	let file = $state<FileKey>(mission.open);
	let hintsShown = $state(0);
	let showSolution = $state(false);
	let restarted = $state(false);

	onMount(() => progress.load());

	const states = $derived(checkGoals(setup, mission.goals));
	const metCount = $derived(Object.values(states).filter((s) => s.ok).length);
	const allMet = $derived(metCount === mission.goals.length);

	$effect(() => {
		if (allMet) progress.complete(mission.id);
	});

	const listOf = (items: string[]) =>
		items.length <= 1
			? items.join('')
			: `${items.slice(0, -1).join(', ')} ${lang === 'de' ? 'und' : 'and'} ${items.at(-1)}`;

	function nowText(g: Goal, s: GoalState): string {
		if (s.kind === 'session') {
			const m = s.model;
			const e = s.effort;
			const from =
				m.from === 'setting' && m.file
					? levelFile[m.file]
					: t(lang, `missions.modelFrom.${m.from}` as MessageKey);
			const effortFrom =
				e.from === 'setting' && e.settings.source
					? t(lang, 'missions.effortFrom.setting', {
							key: e.settings.key ?? 'effortLevel',
							file: levelFile[e.settings.source]
						})
					: t(lang, `missions.effortFrom.${e.from ?? 'model'}` as MessageKey);
			const text = t(lang, 'missions.session', {
				model: m.model,
				from,
				effort: e.level ?? '–',
				effortFrom
			});
			return e.settings.userIgnored && e.from === 'model'
				? `${text} ${t(lang, 'missions.userIgnored')}`
				: text;
		}
		if (s.kind === 'mode') {
			const { mode, modeFrom } = s.start;
			if (modeFrom === 'default') return t(lang, 'missions.modeDefault');
			if (modeFrom === 'flag') return t(lang, 'missions.modeFlag', { mode });
			return t(lang, 'missions.mode', { mode, file: levelFile[modeFrom] });
		}
		if (s.kind === 'skill') {
			if (s.missing || !s.who) return t(lang, 'missions.skillMissing');
			const name = g.check.kind === 'skill' ? g.check.path.split('/').at(-2) : '';
			if (s.who.refused)
				return t(lang, `missions.skillRefused.${s.who.refused}`, { name: name ?? '' });
			// After "Claude may start it.", the next sentence starts with a capital.
			const may = (text: string) =>
				s.who?.invoker === 'you'
					? text
					: `${t(lang, 'missions.skillClaudeMay')} ${text.charAt(0).toUpperCase()}${text.slice(1)}`;
			const r = s.rendered;
			if (!r) return may('').trim();
			if (!r.ok)
				return may(t(lang, `missions.skillAborted.${r.reason}`, { command: r.injection.command }));
			return may(
				r.injections.length
					? t(lang, 'missions.skillRuns', {
							commands: listOf(r.injections.map((i) => i.command))
						})
					: t(lang, 'missions.skillRunsPlain')
			);
		}
		if (s.kind === 'mention') {
			const m = s.mention;
			if (m.kind !== 'pathOnly') return t(lang, `missions.mention.${m.kind}`);
			const from = s.disabled.from;
			return t(lang, `missions.mention.pathOnly.${m.reason ?? 'disabled'}`, {
				// Missions set no shell variable, so a settings file decides.
				file: from && from !== 'shell' ? levelFile[from] : ''
			});
		}
		if (s.kind === 'agent') {
			const name = g.check.kind === 'agent' ? g.check.name : '';
			if (!s.def || !s.pool) return t(lang, 'missions.agentMissing', { name });
			return t(lang, 'missions.agent', {
				name,
				tools: listOf(s.pool.tools),
				model: s.model ?? ''
			});
		}
		if (s.kind === 'setting') {
			const file = g.check.kind === 'setting' ? levelFile[g.check.source] : '';
			return s.value === undefined
				? t(lang, 'missions.settingUnset', { file })
				: t(lang, 'missions.settingValue', { file, value: JSON.stringify(s.value) });
		}
		if (s.kind === 'memory')
			return s.files.length
				? t(lang, 'missions.inContext', {
						files: s.files.map((p) => shortPath(setup, p)).join(', ')
					})
				: t(lang, 'missions.notInContext');
		if (s.kind === 'server') {
			const name = g.check.kind === 'server' ? g.check.name : '';
			const v = s.server;
			if (!v) return t(lang, 'missions.serverMissing', { name });
			const key = v.status === 'asks' ? 'nobody' : v.approval;
			return t(lang, `missions.server.${key}`, {
				name,
				file: v.approvalFrom ? levelFile[v.approvalFrom] : ''
			});
		}
		if (s.kind === 'plugin') {
			if (g.check.kind !== 'plugin') return '';
			if (!g.check.id) {
				const name = g.check.marketplace ?? '';
				const mk = s.marketplace;
				if (!mk) return t(lang, 'missions.marketplaceMissing', { name });
				return t(lang, `missions.marketplace.${mk.status}`, {
					name,
					file: mk.from ? levelFile[mk.from] : ''
				});
			}
			const id = g.check.id;
			const p = s.plugin;
			if (!p || (p.status === 'off' && p.enabledFrom === 'default'))
				return t(lang, 'missions.pluginOffDefault', { id });
			const file = p.enabledFrom === 'default' ? '' : levelFile[p.enabledFrom];
			return t(lang, `missions.plugin.${p.status}`, { id, file });
		}
		if (s.kind === 'headless') {
			const run = s.run;
			if (!run) return t(lang, 'missions.headlessNoCommand');
			const e = run.errors[0];
			if (e)
				return t(lang, `missions.headlessError.${e.code}`, {
					arg: 'arg' in e ? e.arg : '',
					value: 'value' in e ? e.value : ''
				});
			if (g.check.kind === 'headless' && g.check.output)
				return t(lang, `missions.headlessOutput.${run.flags.outputFormat}`);
			const status = s.result
				? t(lang, `missions.headlessStatus.${s.result.status}`)
				: t(lang, 'missions.headlessAuto');
			return t(lang, 'missions.headlessMode', { mode: run.mode ?? '', status });
		}
		const r = s.record;
		const reason =
			r.reason === 'hookDeny' || r.reason === 'hookAsk' || r.reason === 'hookAllow'
				? t(lang, `lab.reason.${r.reason}`)
				: t(lang, `perm.reason.${r.reason}` as MessageKey, {
						rule: r.rule?.text ?? '',
						path: 'path' in r.outcome.call ? r.outcome.call.path : ''
					});
		const where = r.rule ? ' ' + t(lang, 'missions.ruleFile', { file: r.rule.file }) : '';
		return `${t(lang, `perm.${r.decision}`)}. ${reason}${where}`;
	}

	const solutionFiles = $derived(
		labFiles(setup)
			.filter((f) => f.key in mission.solution)
			.map((f) => ({ key: f.key, name: f.name, text: mission.solution[f.key] ?? '' }))
	);

	function useFile(key: FileKey, text: string) {
		writeFile(setup, key, text);
		file = key;
		restarted = false;
	}

	function restart() {
		progress.restart(mission.id);
		setup = mission.start();
		file = mission.open;
		hintsShown = 0;
		showSolution = false;
		restarted = true;
	}
</script>

<div class="text">
	<div class="story">
		<RichText text={mission.story[lang]} />
	</div>

	<section aria-labelledby="goals-h">
		<h2 id="goals-h">{t(lang, 'missions.goals')}</h2>
		<p class="how">{t(lang, 'missions.howTo')}</p>
		<ul class="goals">
			{#each mission.goals as g (g.id)}
				{@const s = states[g.id]}
				<li class:done={s.ok}>
					<span class="check" aria-hidden="true">{s.ok ? '✓' : ''}</span>
					<span>
						<RichText text={g.label[lang]} inline />
						<span class="visually-hidden">
							({t(lang, s.ok ? 'missions.goalDone' : 'missions.goalOpen')})
						</span>
						<span class="now">{t(lang, 'missions.now')} {nowText(g, s)}</span>
					</span>
				</li>
			{/each}
		</ul>
		<p class="count" aria-live="polite">
			{t(lang, 'missions.met', { done: metCount, n: mission.goals.length })}
		</p>
	</section>
</div>

<section class="files" aria-labelledby="files-h">
	<h2 id="files-h">{t(lang, 'missions.files')}</h2>
	<FileEditor bind:setup bind:selected={file} />
	{#if restarted}
		<p class="msg" role="status">{t(lang, 'missions.restartDone')}</p>
	{/if}
</section>

<div class="text">
	<div class="after" aria-live="polite">
		{#if allMet}
			<div class="success panel">
				<h2>{t(lang, 'missions.success')}</h2>
				<RichText text={mission.success[lang]} />
				{#if next}
					<a class="button primary" href={missionHref(lang, next.id)}>
						{t(lang, 'missions.next', { title: next.title[lang] })} →
					</a>
				{:else}
					<a class="button" href={missionsHref(lang)}>{t(lang, 'missions.allDone')}</a>
				{/if}
			</div>
		{/if}
	</div>

	<section aria-labelledby="hints-h">
		<h2 id="hints-h">{t(lang, 'missions.hints')}</h2>
		{#if hintsShown}
			<ol class="hints">
				{#each mission.hints.slice(0, hintsShown) as h, i (i)}
					<li><RichText text={h[lang]} inline /></li>
				{/each}
			</ol>
		{/if}
		<div class="actions">
			{#if hintsShown < mission.hints.length}
				<button class="button" onclick={() => hintsShown++}>
					{t(lang, hintsShown ? 'missions.anotherHint' : 'missions.hint', {
						shown: hintsShown,
						n: mission.hints.length
					})}
				</button>
			{/if}
			<button
				class="button"
				aria-expanded={showSolution}
				onclick={() => (showSolution = !showSolution)}
			>
				{t(lang, showSolution ? 'missions.hideSolution' : 'missions.solution')}
			</button>
			<button class="button" onclick={restart}>{t(lang, 'missions.restart')}</button>
		</div>
		{#if showSolution}
			<ul class="solution">
				{#each solutionFiles as f (f.key)}
					<li>
						<p><code>{f.name}</code></p>
						<pre>{f.text}</pre>
						<button class="button small" onclick={() => useFile(f.key, f.text)}>
							{t(lang, 'missions.useFile')}
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>

<style>
	.text {
		max-width: var(--content-width);
	}
	.story :global(p) {
		font-size: 1.05rem;
	}
	h2 {
		font-size: 1.1rem;
		margin: 1.75rem 0 0.6rem;
	}
	.goals {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.6rem;
	}
	.goals li {
		display: flex;
		gap: 0.6rem;
		align-items: baseline;
	}
	.now {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.88rem;
		color: var(--ink-2);
	}
	.how,
	.count {
		margin: 0.5rem 0 0.75rem;
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	.count {
		font-weight: 600;
	}
	.check {
		flex: none;
		display: inline-grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		border: 2px solid var(--border);
		font-size: 0.8rem;
		font-weight: 700;
		transform: translateY(0.2rem);
	}
	.done .check {
		border-color: var(--good);
		background: var(--good);
		color: var(--page);
	}
	.files {
		margin-top: 0.5rem;
	}
	.after:empty {
		display: none;
	}
	.msg {
		margin: 0.75rem 0 0;
		padding: 0.5rem 0.8rem;
		border-left: 3px solid var(--border);
		background: var(--surface-2);
	}
	.success {
		margin-top: 1.5rem;
		padding: 1rem 1.2rem;
		border-color: var(--good);
	}
	.success h2 {
		margin-top: 0;
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.button {
		display: inline-block;
		font: 600 0.9rem var(--font);
		padding: 0.45rem 0.9rem;
		border-radius: 6px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
		text-decoration: none;
	}
	.button:hover {
		border-color: var(--accent);
	}
	.button.primary {
		background: var(--accent-fill);
		border-color: var(--accent-fill);
		color: var(--accent-ink);
	}
	.button.small {
		font-size: 0.82rem;
		padding: 0.25rem 0.6rem;
	}
	.hints {
		margin: 0 0 0.75rem;
		padding-left: 1.4rem;
		display: grid;
		gap: 0.4rem;
	}
	.solution {
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
		display: grid;
		gap: 1rem;
	}
	.solution p {
		margin: 0 0 0.3rem;
	}
	.solution pre {
		margin: 0 0 0.4rem;
		padding: 0.5rem 0.75rem;
		white-space: pre-wrap;
		font: 0.88rem var(--mono);
		background: var(--surface-2);
		border-radius: 6px;
	}
</style>
