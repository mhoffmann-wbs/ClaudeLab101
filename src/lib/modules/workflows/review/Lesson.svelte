<!--
	One session's changes against four ways to look at or undo them: /diff's turn views, /code-review,
	/rewind (Restore code to prompt 1) and git restore. Pick a lens to see why each change is or isn't
	reached. Every cell comes from play.ts (rewind through sim/session/checkpoints).
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { conversation, lensCommand, lenses, rows, type Lens } from './examples.ts';
	import { cell, type Why } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			prompts: 'Your prompts',
			matrix: 'Which change each one reaches',
			change: 'Change',
			pick: 'Show why for',
			hit: {
				turnView: ['shown', 'not shown'],
				codeReview: ['reviewed', 'not reviewed'],
				rewind: ['undone', 'stays'],
				gitRestore: ['undone', 'stays']
			} as Record<Lens, [string, string]>,
			why: {
				claudeEdit: 'One of Claude’s file edits: the turn view lists it.',
				notClaudeEdit:
					'Not one of Claude’s file edits, so only the Current view (the working tree) shows it.',
				tracked: 'Git tracks the file, so its uncommitted change counts.',
				untracked: 'A new file git doesn’t track yet. Only changes to tracked files count.',
				ignored: '.gitignore lists data/, so git doesn’t see the file at all.',
				restored: 'Claude edited the file with its file tools, so the checkpoint has it.',
				restoredYours:
					'Claude edited this file, so the restore puts it back, and your later comment is lost with it.',
				deleted:
					'Claude created the file after the checkpoint. The docs don’t say what a restore does with it; the simulator assumes it removes it.',
				stays: 'Claude’s file tools never touched this file, so no checkpoint covers it.'
			} as Record<Why, string>
		},
		de: {
			prompts: 'Deine Prompts',
			matrix: 'Welche Änderung jedes davon erreicht',
			change: 'Änderung',
			pick: 'Begründung zeigen für',
			hit: {
				turnView: ['gezeigt', 'nicht gezeigt'],
				codeReview: ['geprüft', 'nicht geprüft'],
				rewind: ['zurückgenommen', 'bleibt'],
				gitRestore: ['zurückgenommen', 'bleibt']
			} as Record<Lens, [string, string]>,
			why: {
				claudeEdit: 'Eine von Claudes Dateiänderungen: Die Zug-Ansicht listet sie.',
				notClaudeEdit:
					'Keine von Claudes Dateiänderungen, also zeigt sie nur die Ansicht Current (der Arbeitsbaum).',
				tracked: 'Git verfolgt die Datei, also zählt ihre nicht committete Änderung.',
				untracked:
					'Eine neue Datei, die git noch nicht verfolgt. Es zählen nur Änderungen an verfolgten Dateien.',
				ignored: '.gitignore enthält data/, also sieht git die Datei gar nicht.',
				restored:
					'Claude hat die Datei mit seinen Datei-Tools geändert, also hat der Checkpoint sie.',
				restoredYours:
					'Claude hat diese Datei geändert, also setzt die Wiederherstellung sie zurück, und dein späterer Kommentar geht mit verloren.',
				deleted:
					'Claude hat die Datei nach dem Checkpoint angelegt. Was eine Wiederherstellung mit ihr macht, sagt die Dokumentation nicht; der Simulator nimmt an, dass sie sie entfernt.',
				stays:
					'Claudes Datei-Tools haben diese Datei nie angefasst, also deckt sie kein Checkpoint ab.'
			} as Record<Why, string>
		}
	};
	const s = $derived(L[lang]);

	let lens = $state<Lens>('codeReview');
	const col = $derived(lenses.indexOf(lens));
	const matrix = $derived(rows.map((r) => ({ r, cells: lenses.map((l) => cell(r, l)) })));
</script>

<div class="lesson">
	<p class="label">{s.prompts}</p>
	<ol class="prompts">
		{#each conversation.turns as t, i (i)}<li><code>{t.prompt}</code></li>{/each}
	</ol>

	<h3 id="review-matrix">{s.matrix}</h3>
	<div class="scroll" role="region" aria-labelledby="review-matrix">
		<table>
			<thead>
				<tr>
					<th scope="col">{s.change}</th>
					{#each lenses as l, j (l)}
						<th scope="col" class:sel={j === col}>
							<button type="button" class="colpick" onclick={() => (lens = l)}>
								<code>{lensCommand[l]}</code>
							</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each matrix as { r, cells } (r.id)}
					<tr>
						<th scope="row"><span class="turn">{r.turn + 1}</span> {r.label[lang]}</th>
						{#each cells as c, j (j)}
							<td class:hit={c.hit} class:sel={j === col}>
								<span class="chip">{s.hit[lenses[j]][c.hit ? 0 : 1]}</span>
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="pick">
		<SegmentedControl
			label={s.pick}
			options={lenses.map((l) => ({ value: l, label: lensCommand[l] }))}
			bind:value={lens}
		/>
	</div>
	<ul class="why">
		{#each matrix as { r, cells } (r.id)}
			<li class:hit={cells[col].hit}>
				<div class="row">
					<span>{r.label[lang]}</span>
					<span class="chip">{s.hit[lens][cells[col].hit ? 0 : 1]}</span>
				</div>
				<p>{s.why[cells[col].why]}</p>
			</li>
		{/each}
	</ul>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	.label {
		font-weight: 600;
		margin: 0 0 0.3rem !important;
	}
	.prompts {
		margin: 0 0 1rem;
		padding-left: 1.4rem;
	}
	.prompts code {
		font-size: 0.85rem;
	}
	h3 {
		font-size: 1rem;
		margin: 0 0 0.4rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		min-width: 40rem;
		font-size: 0.88rem;
	}
	th,
	td {
		border-bottom: 1px solid var(--border);
		padding: 0.35rem 0.45rem;
		text-align: left;
		vertical-align: top;
	}
	tbody th {
		font-weight: 400;
	}
	.turn {
		display: inline-block;
		min-width: 1.2rem;
		font-weight: 700;
		color: var(--ink-2);
	}
	thead th code {
		font-size: 0.78rem;
		white-space: nowrap;
	}
	.colpick {
		background: none;
		border: 0;
		padding: 0;
		color: inherit;
		cursor: pointer;
		text-align: left;
	}
	.sel {
		background: var(--surface-2);
	}
	td,
	.why > li {
		--c: var(--muted);
	}
	td.hit,
	.why > li.hit {
		--c: var(--good);
	}
	.chip {
		display: inline-block;
		font-size: 0.76rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		color: var(--ink);
		white-space: nowrap;
	}
	.pick {
		margin: 1rem 0 0.6rem;
	}
	.why {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.why > li {
		border-left: 4px solid var(--c);
		background: color-mix(in srgb, var(--c) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
		padding: 0.45rem 0.75rem;
	}
	.why .row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.why p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.9rem !important;
		color: var(--ink-2);
	}
</style>
