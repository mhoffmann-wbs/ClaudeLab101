<!--
	A first session, call by call: pick a prompt and see the tool calls Claude makes for it, each with
	its decision in Manual mode and the reason. Add your own call as `Tool(input)` or a plain command.
	Every outcome comes from sim/permissions.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { decide } from '#lib/sim/permissions/decide.ts';
	import type { Outcome, ToolCall } from '#lib/sim/permissions/types.ts';
	import { callLabel, parseCall } from '#lib/sim/permissions/call.ts';
	import { env, task, turns, type Turn } from './examples.ts';

	const lang = $derived(currentLang());

	const L = {
		en: {
			turn: 'Prompt',
			explore: '1 · explore',
			change: '2 · change',
			calls: 'Tool calls, in Manual mode',
			tally: '{run} ran without asking, {ask} asked you',
			yours: 'Your own tool call (added as the last one)',
			yoursPlaceholder: 'e.g. Read(~/.ssh/config) or git push',
			yoursHint: 'Write Read(path), Edit(path), Write(path), WebFetch(url), or a shell command.'
		},
		de: {
			turn: 'Prompt',
			explore: '1 · erkunden',
			change: '2 · ändern',
			calls: 'Tool-Aufrufe, im Manual-Modus',
			tally: '{run} liefen ohne Nachfrage, {ask} fragten dich',
			yours: 'Dein eigener Tool-Aufruf (als letzter angehängt)',
			yoursPlaceholder: 'z. B. Read(~/.ssh/config) oder git push',
			yoursHint:
				'Schreib Read(Pfad), Edit(Pfad), Write(Pfad), WebFetch(URL) oder einen Shell-Befehl.'
		}
	};
	const s = $derived(L[lang]);

	let turnId = $state<Turn['id']>('explore');
	let own = $state('');

	const turn = $derived(turns.find((x) => x.id === turnId)!);
	const ownCall = $derived(parseCall(own, env));
	const rows = $derived(
		[...turn.steps.map((st) => st.call), ...(ownCall ? [ownCall] : [])].map((call) => ({
			call,
			out: decide(call, [], 'default', env)
		}))
	);
	const ran = $derived(rows.filter((r) => r.out.decision === 'allow').length);
	const asked = $derived(rows.filter((r) => r.out.decision === 'ask').length);

	function reason(call: ToolCall, out: Outcome): string {
		const path = 'path' in call ? call.path : '';
		return t(lang, `perm.reason.${out.reason}` as MessageKey, { rule: out.rule?.text ?? '', path });
	}
</script>

<div class="lesson">
	<div class="term" aria-hidden="true">
		<p><span class="dim">~/sleeper $</span> {task.start}</p>
		<p class="dim">⏸ manual mode on</p>
	</div>

	<div class="pick">
		<SegmentedControl
			label={s.turn}
			options={[
				{ value: 'explore', label: s.explore },
				{ value: 'change', label: s.change }
			]}
			bind:value={turnId}
		/>
	</div>

	<p class="prompt"><span aria-hidden="true">&gt;</span> {turn.prompt[lang]}</p>

	<h3>{s.calls}</h3>
	<ol class="calls">
		{#each rows as { call, out }, i (i)}
			<li class={out.decision}>
				<div class="row">
					<code>{callLabel(call)}</code>
					<span class="chip">{t(lang, `perm.${out.decision}`)}</span>
				</div>
				<p>{reason(call, out)}</p>
			</li>
		{/each}
	</ol>
	<p class="tally" aria-live="polite">
		{s.tally.replace('{run}', String(ran)).replace('{ask}', String(asked))}
	</p>

	<label class="own">
		<span>{s.yours}</span>
		<input type="text" bind:value={own} placeholder={s.yoursPlaceholder} spellcheck="false" />
		<small>{s.yoursHint}</small>
	</label>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.term {
		font-family: var(--mono);
		font-size: 0.88rem;
		padding: 0.6rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		overflow-x: auto;
	}
	.term p {
		margin: 0 !important;
		white-space: pre-wrap;
	}
	.dim {
		color: var(--ink-2);
	}
	.pick {
		margin: 1rem 0 0.25rem;
		overflow-x: auto;
	}
	.prompt {
		font-family: var(--mono);
		font-size: 0.92rem !important;
		margin: 0.75rem 0 0 !important;
		padding: 0.45rem 0.75rem;
		border-left: 4px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.calls {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.calls > li {
		--c: var(--muted);
		border-left: 4px solid var(--c);
		background: color-mix(in srgb, var(--c) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
		padding: 0.45rem 0.75rem;
	}
	.allow {
		--c: var(--good) !important;
	}
	.ask {
		--c: var(--series-2) !important;
	}
	.deny {
		--c: var(--critical) !important;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.row code {
		word-break: break-all;
	}
	.calls p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
		color: var(--ink-2);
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
	.tally {
		font-size: 0.92rem !important;
		color: var(--ink-2);
		margin: 0.6rem 0 0 !important;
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
	.own small {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
</style>
