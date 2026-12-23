<!--
	The mode matrix: the same Night Train calls decided in each permission mode, side by side. Pick a
	mode to see why each call gets its decision there. Every outcome comes from sim/permissions.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { decide } from '#lib/sim/permissions/decide.ts';
	import { rulesOf } from '#lib/sim/permissions/rules.ts';
	import type { Env, Mode, Outcome, ToolCall } from '#lib/sim/permissions/types.ts';
	import { matrixModes, rows, settings, statusBar } from './examples.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const rules = rulesOf(JSON.parse(settings).permissions, 'project');
	const lang = $derived(currentLang());

	const L = {
		en: {
			settings: '.claude/settings.json',
			matrix: 'The same calls in each permission mode',
			call: 'Tool call',
			mode: 'Show why, in mode',
			status: 'Status bar',
			why: 'Why, in {mode}',
			yours: 'Your own Bash command (added as the last row)',
			yoursPlaceholder: 'e.g. touch src/couchette.ts'
		},
		de: {
			settings: '.claude/settings.json',
			matrix: 'Dieselben Aufrufe in jedem Berechtigungsmodus',
			call: 'Tool-Aufruf',
			mode: 'Begründung zeigen für den Modus',
			status: 'Statusleiste',
			why: 'Warum, im Modus {mode}',
			yours: 'Dein eigener Bash-Befehl (als letzte Zeile)',
			yoursPlaceholder: 'z. B. touch src/couchette.ts'
		}
	};
	const s = $derived(L[lang]);

	let mode = $state<Mode>('default');
	let own = $state('');

	const calls = $derived<ToolCall[]>([
		...rows.map((r) => r.call),
		...(own.trim() ? [{ tool: 'Bash', command: own.trim() } as ToolCall] : [])
	]);
	const matrix = $derived(
		calls.map((call) => ({ call, outs: matrixModes.map((m) => decide(call, rules, m, env)) }))
	);
	const col = $derived(matrixModes.indexOf(mode));

	function label(call: ToolCall): string {
		if ('command' in call) return `Bash(${call.command})`;
		if ('path' in call) return `${call.tool}(${call.path})`;
		return call.tool;
	}

	function reason(call: ToolCall, out: Outcome): string {
		const path = 'path' in call ? call.path : '';
		return t(lang, `perm.reason.${out.reason}` as MessageKey, { rule: out.rule?.text ?? '', path });
	}
</script>

<div class="lesson">
	<p class="file">{s.settings}</p>
	<pre><code>{settings}</code></pre>

	<h3 id="modes-matrix">{s.matrix}</h3>
	<div class="scroll" role="region" aria-labelledby="modes-matrix">
		<table>
			<thead>
				<tr>
					<th scope="col">{s.call}</th>
					{#each matrixModes as m, j (m)}
						<th scope="col" class:sel={j === col}>
							<button type="button" class="colpick" onclick={() => (mode = m)}>{m}</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each matrix as { call, outs }, i (i)}
					<tr>
						<th scope="row"><code>{label(call)}</code></th>
						{#each outs as out, j (j)}
							<td class="{out.decision} cell" class:sel={j === col}>
								<span class="chip">{t(lang, `perm.${out.decision}`)}</span>
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<label class="own">
		<span>{s.yours}</span>
		<input type="text" bind:value={own} placeholder={s.yoursPlaceholder} spellcheck="false" />
	</label>

	<div class="mode">
		<SegmentedControl
			label={s.mode}
			options={matrixModes.map((m) => ({ value: m, label: m }))}
			bind:value={mode}
		/>
	</div>
	<p class="status">{s.status}: <code>{statusBar[mode]}</code></p>

	<h3>{s.why.replace('{mode}', mode)}</h3>
	<ul class="why">
		{#each matrix as { call, outs }, i (i)}
			<li class={outs[col].decision}>
				<div class="row">
					<code>{label(call)}</code>
					<span class="chip">{t(lang, `perm.${outs[col].decision}`)}</span>
				</div>
				<p>{reason(call, outs[col])}</p>
			</li>
		{/each}
	</ul>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.file {
		font-family: var(--mono);
		font-size: 0.9rem;
		margin: 0 0 0.35rem !important;
	}
	pre {
		margin: 0;
		padding: 0.6rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		font-size: 0.88rem;
		overflow-x: auto;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		font-size: 0.88rem;
	}
	th,
	td {
		padding: 0.3rem 0.4rem;
		border-bottom: 1px solid var(--border);
		text-align: center;
	}
	th[scope='row'] {
		text-align: left;
		font-weight: 400;
		word-break: break-all;
		min-width: 11rem;
	}
	thead th.sel,
	td.sel {
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	.colpick {
		font: inherit;
		font-family: var(--mono);
		font-size: 0.8rem;
		font-weight: 700;
		background: none;
		border: none;
		color: var(--ink);
		cursor: pointer;
		padding: 0.15rem 0.2rem;
		text-decoration: underline dotted;
		white-space: nowrap;
	}
	.cell,
	.why > li {
		--c: var(--muted);
	}
	.allow {
		--c: var(--good);
	}
	.ask {
		--c: var(--series-2);
	}
	.deny {
		--c: var(--critical);
	}
	.chip {
		display: inline-block;
		font-size: 0.78rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		background: color-mix(in srgb, var(--c) 14%, var(--surface));
		color: var(--ink);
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
		font-size: 0.9rem;
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
	}
	.mode {
		margin: 1.25rem 0 0.25rem;
		overflow-x: auto;
	}
	.status {
		font-size: 0.92rem !important;
		color: var(--ink-2);
		margin: 0.25rem 0 0 !important;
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
	.why code {
		word-break: break-all;
	}
	.why p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
		color: var(--ink-2);
	}
</style>
