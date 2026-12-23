<!--
	One PreToolUse hook, ten replies, four calls: the final decision per cell, how Claude Code reads the
	reply you pick, and what exit 2 does on each event. Every outcome comes from sim/hooks (interpret,
	combine, decideWithHooks) over the module's settings; this component only renders it.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { combine, decideWithHooks, interpret, type HookedOutcome } from '#lib/sim/hooks/run.ts';
	import { callLabel } from '#lib/sim/permissions/call.ts';
	import type { Env } from '#lib/sim/permissions/types.ts';
	import { permissionRules, resolveSettings } from '#lib/sim/settings/resolve.ts';
	import { eventRows } from './events.ts';
	import { calls, replies, settings } from './examples.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const rules = permissionRules(resolveSettings({ cli: settings }));
	const lang = $derived(currentLang());

	const L = {
		en: {
			matrix: 'What the hook replies, and what becomes of each call',
			reply: 'Reply',
			pick: 'Pick a reply to see how Claude Code reads it.',
			exit: 'Exit code',
			stdout: 'stdout',
			stderr: 'stderr',
			empty: '(nothing)',
			kind: {
				success: 'Success: the JSON fields (if any) apply.',
				blocking: 'Blocking error: the call is stopped.',
				nonBlocking: 'Non-blocking error: you see a “hook failed” notice, and the call goes ahead.'
			},
			claudeSees: 'Claude sees',
			perEvent: 'Exit 2 on each event',
			event: 'Event',
			stops: 'What happens',
			reads: 'Who reads stderr',
			stopText: {
				SessionStart: 'The session starts anyway',
				UserPromptSubmit: 'The prompt is rejected',
				PreToolUse: 'The tool call is blocked',
				PostToolUse: 'Nothing: the tool already ran',
				Stop: 'Claude keeps working instead of stopping'
			} as Record<string, string>,
			who: { claude: 'Claude', you: 'you', nobody: 'nobody' },
			labels: {
				silent: 'Exit 0, no output',
				exit2: 'Exit 2, a reason on stderr',
				exit1: 'Exit 1, an error on stderr',
				jsonDeny: 'Exit 0, JSON deny',
				jsonAsk: 'Exit 0, JSON ask',
				jsonAllow: 'Exit 0, JSON allow',
				exit2Allow: 'Exit 2, JSON allow',
				exit1Allow: 'Exit 1, JSON allow',
				brokenJson: 'Exit 0, broken JSON',
				context: 'Exit 0, JSON additionalContext'
			} as Record<string, string>
		},
		de: {
			matrix: 'Was der Hook antwortet und was aus jedem Aufruf wird',
			reply: 'Antwort',
			pick: 'Wähl eine Antwort, um zu sehen, wie Claude Code sie liest.',
			exit: 'Exit-Code',
			stdout: 'stdout',
			stderr: 'stderr',
			empty: '(nichts)',
			kind: {
				success: 'Erfolg: Die JSON-Felder (falls vorhanden) gelten.',
				blocking: 'Blockierender Fehler: Der Aufruf wird gestoppt.',
				nonBlocking:
					'Nicht blockierender Fehler: Du siehst einen Hinweis „hook failed“, und der Aufruf läuft weiter.'
			},
			claudeSees: 'Claude sieht',
			perEvent: 'Exit 2 bei jedem Event',
			event: 'Event',
			stops: 'Was passiert',
			reads: 'Wer stderr liest',
			stopText: {
				SessionStart: 'Die Sitzung startet trotzdem',
				UserPromptSubmit: 'Der Prompt wird abgewiesen',
				PreToolUse: 'Der Tool-Aufruf wird blockiert',
				PostToolUse: 'Nichts: Das Tool ist schon gelaufen',
				Stop: 'Claude arbeitet weiter, statt aufzuhören'
			} as Record<string, string>,
			who: { claude: 'Claude', you: 'du', nobody: 'niemand' },
			labels: {
				silent: 'Exit 0, keine Ausgabe',
				exit2: 'Exit 2, Begründung auf stderr',
				exit1: 'Exit 1, Fehler auf stderr',
				jsonDeny: 'Exit 0, JSON deny',
				jsonAsk: 'Exit 0, JSON ask',
				jsonAllow: 'Exit 0, JSON allow',
				exit2Allow: 'Exit 2, JSON allow',
				exit1Allow: 'Exit 1, JSON allow',
				brokenJson: 'Exit 0, kaputtes JSON',
				context: 'Exit 0, JSON additionalContext'
			} as Record<string, string>
		}
	};
	const s = $derived(L[lang]);

	let selected = $state('exit2');

	const cells = replies.map((r) => {
		const effect = combine('PreToolUse', [r.result]);
		return {
			reply: r,
			effect,
			kind: interpret(r.result).kind,
			outcomes: calls.map((c) => decideWithHooks(c.call, effect, rules, 'default', env))
		};
	});
	const current = $derived(cells.find((c) => c.reply.id === selected)!);

	function reason(o: HookedOutcome): string {
		const r = o.reason;
		if (r === 'hookDeny' || r === 'hookAsk' || r === 'hookAllow') return t(lang, `lab.reason.${r}`);
		const call = o.call;
		return t(lang, `perm.reason.${r}` as MessageKey, {
			rule: o.rule?.text ?? '',
			path: 'path' in call ? call.path : ''
		});
	}
</script>

<div class="lesson">
	<h3 id="ec-matrix">{s.matrix}</h3>
	<div class="scroll">
		<table aria-labelledby="ec-matrix">
			<thead>
				<tr>
					<th scope="col">{s.reply}</th>
					{#each calls as c (c.id)}<th scope="col"><code>{callLabel(c.call)}</code></th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each cells as cell (cell.reply.id)}
					<tr class:selected={cell.reply.id === selected}>
						<th scope="row">
							<button
								type="button"
								aria-pressed={cell.reply.id === selected}
								onclick={() => (selected = cell.reply.id)}
							>
								{s.labels[cell.reply.id]}
							</button>
						</th>
						{#each cell.outcomes as o, i (i)}
							<td class={o.decision} title={reason(o)}>
								<span class="chip">{t(lang, `perm.${o.decision}`)}</span>
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="detail" aria-live="polite">
		<h4>{s.labels[current.reply.id]}</h4>
		<dl>
			<dt>{s.exit}</dt>
			<dd><code>{current.reply.result.exit}</code></dd>
			<dt>{s.stdout}</dt>
			<dd><code>{current.reply.result.stdout ?? s.empty}</code></dd>
			<dt>{s.stderr}</dt>
			<dd><code>{current.reply.result.stderr ?? s.empty}</code></dd>
		</dl>
		<p>{s.kind[current.kind]}</p>
		{#each [...current.effect.reasons, ...current.effect.context] as text, i (i)}
			<p class="sees">{s.claudeSees}: {text}</p>
		{/each}
		<ul class="why">
			{#each current.outcomes as o, i (i)}
				<li><code>{callLabel(calls[i].call)}</code>: {reason(o)}</li>
			{/each}
		</ul>
	</div>

	<h3 id="ec-events">{s.perEvent}</h3>
	<div class="scroll">
		<table aria-labelledby="ec-events" class="events">
			<thead>
				<tr>
					<th scope="col">{s.event}</th>
					<th scope="col">{s.stops}</th>
					<th scope="col">{s.reads}</th>
				</tr>
			</thead>
			<tbody>
				{#each eventRows as row (row.event)}
					<tr>
						<th scope="row"><code>{row.event}</code></th>
						<td>{s.stopText[row.event]}</td>
						<td>{s.who[row.goesTo]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	h4 {
		margin: 0 0 0.4rem;
		font-size: 0.95rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.88rem;
		width: 100%;
	}
	th,
	td {
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--border);
		text-align: left;
		vertical-align: middle;
	}
	thead th {
		font-weight: 600;
		white-space: nowrap;
	}
	tbody th {
		font-weight: normal;
		min-width: 10rem;
	}
	table:not(.events) {
		min-width: 40rem;
	}
	tbody th button {
		font: inherit;
		text-align: left;
		background: none;
		border: 1px solid transparent;
		border-radius: 6px;
		padding: 0.15rem 0.4rem;
		color: var(--ink);
		cursor: pointer;
	}
	tbody th button:hover {
		border-color: var(--border);
	}
	tr.selected th button {
		border-color: var(--accent);
		font-weight: 600;
	}
	td {
		--c: var(--muted);
	}
	td.allow {
		--c: var(--good);
	}
	td.ask {
		--c: var(--series-2);
	}
	td.deny {
		--c: var(--critical);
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
	.detail {
		margin-top: 0.75rem;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface);
		font-size: 0.92rem;
	}
	dl {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 0.2rem 0.75rem;
		margin: 0 0 0.5rem;
	}
	dt {
		color: var(--ink-2);
	}
	dd {
		margin: 0;
	}
	code {
		font-size: 0.82rem;
		overflow-wrap: anywhere;
	}
	.sees {
		background: var(--surface-2);
		padding: 0.3rem 0.5rem;
		border-radius: 6px;
	}
	.why {
		margin: 0.5rem 0 0;
		padding-left: 1.1rem;
		color: var(--ink-2);
	}
</style>
