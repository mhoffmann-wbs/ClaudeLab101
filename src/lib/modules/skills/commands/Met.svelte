<!--
	The commands the app has used so far, grouped by the docs' "Commands across a typical workflow"
	sections, each with the module where you met it (sim/commands → catalog `met`).
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { getModule } from '#lib/modules/registry.ts';
	import { moduleHref } from '#lib/paths.ts';
	import { commands, type Stage } from '#lib/sim/commands/catalog.ts';
	import { purpose } from './examples.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			caption: 'Commands you’ve met so far',
			command: 'Command',
			does: 'What it does',
			met: 'Where you met it',
			skill: 'Skill',
			stage: {
				firstSession: 'First session in a repo',
				duringTask: 'During a task',
				parallel: 'Run work in parallel',
				ship: 'Before you ship',
				between: 'Between sessions',
				wrong: 'When something is wrong',
				other: 'Elsewhere'
			} as Record<Stage, string>
		},
		de: {
			caption: 'Befehle, die du bisher kennst',
			command: 'Befehl',
			does: 'Was er tut',
			met: 'Wo du ihn kennengelernt hast',
			skill: 'Skill',
			stage: {
				firstSession: 'Erste Sitzung in einem Repo',
				duringTask: 'Während einer Aufgabe',
				parallel: 'Arbeit parallel laufen lassen',
				ship: 'Vor dem Ausliefern',
				between: 'Zwischen Sitzungen',
				wrong: 'Wenn etwas schiefgeht',
				other: 'Sonst'
			} as Record<Stage, string>
		}
	};
	const s = $derived(L[lang]);

	const stages = Object.keys(L.en.stage) as Stage[];
	const groups = stages
		.map((stage) => ({ stage, rows: commands.filter((c) => c.met && c.stage === stage) }))
		.filter((g) => g.rows.length);
</script>

<div class="wrap">
	<table>
		<caption>{s.caption}</caption>
		<thead>
			<tr>
				<th scope="col">{s.command}</th><th scope="col">{s.does}</th><th scope="col">{s.met}</th>
			</tr>
		</thead>
		{#each groups as g (g.stage)}
			<tbody>
				<tr class="stage"><th scope="colgroup" colspan="3">{s.stage[g.stage]}</th></tr>
				{#each g.rows as c (c.name)}
					{@const [chapter, slug] = c.met!.split('/')}
					{@const mod = getModule(chapter, slug)}
					<tr>
						<td>
							<code>/{c.name}</code>
							{#if c.kind === 'skill'}<span class="badge">{s.skill}</span>{/if}
						</td>
						<td>{purpose[c.name][lang]}</td>
						<td>
							{#if mod}<a href={moduleHref(lang, chapter, slug)}>{mod.title[lang]}</a>{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		{/each}
	</table>
</div>

<style>
	.wrap {
		overflow-x: auto;
		margin: 1.25rem 0;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		font-size: 0.9rem;
	}
	caption {
		text-align: left;
		font-weight: 600;
		margin-bottom: 0.4rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.35rem 0.6rem;
		border-bottom: 1px solid var(--border);
		vertical-align: baseline;
	}
	thead th {
		font-size: 0.82rem;
		color: var(--ink-2);
	}
	.stage th {
		background: var(--surface-2);
		font-size: 0.85rem;
	}
	td:first-child {
		white-space: nowrap;
	}
	.badge {
		font-size: 0.72rem;
		font-weight: 600;
		padding: 0 0.4rem;
		margin-left: 0.3rem;
		border-radius: 999px;
		border: 1px solid var(--border);
	}
</style>
