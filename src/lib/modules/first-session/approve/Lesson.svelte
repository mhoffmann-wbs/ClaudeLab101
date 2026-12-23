<!--
	Answer the session's permission prompts: each prompt lists the answers it offers, and the
	transcript shows what ran, what you refused and where the turn stopped. Below: the local settings
	file your answers wrote, and what it changes in the next session. Outcomes come from
	sim/permissions (decide, prompt) and sim/settings.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { decide } from '#lib/sim/permissions/decide.ts';
	import type { Answer, Prompt } from '#lib/sim/permissions/prompt.ts';
	import type { Outcome, ToolCall } from '#lib/sim/permissions/types.ts';
	import { callLabel } from '#lib/sim/permissions/call.ts';
	import { calls, defaultAnswers, env, nextSession, prompt } from './examples.ts';
	import { localRules, play, type Status } from './play.ts';

	const lang = $derived(currentLang());
	const uid = $props.id();

	const L = {
		en: {
			auto: 'Auto mode is available to me (adds “Yes, and switch to auto mode”)',
			proceed: 'Do you want to proceed?',
			status: {
				ran: 'runs',
				approved: 'you approved',
				refused: 'you refused',
				classifier: 'classifier',
				notMade: 'never made'
			} as Record<Status, string>,
			comment: 'No, with a comment (Tab)',
			esc: 'Press Esc',
			session: 'Yes, for the rest of this session (Shift+Tab)',
			effect: {
				yes: 'It runs, this once. The same call asks again next time.',
				yesSave: 'It runs, and Claude Code adds {rules} to .claude/settings.local.json.',
				yesSession: 'It runs. The approval holds until the session ends; nothing is saved.',
				yesAuto:
					'It runs, and the session switches to auto mode: from here on a classifier reviews the calls instead of you.',
				no: 'It doesn’t run, and Claude stops the turn.',
				noComment: 'It doesn’t run. Claude gets your comment as the reason and goes on working.',
				esc: 'The same as No without a comment: it doesn’t run, and the turn stops.'
			} as Record<Answer, string>,
			stopped: 'Claude never got here: the turn stopped at your answer above.',
			classifier: 'The session is in auto mode now: the classifier reviews this call.',
			statusBar: 'Status bar',
			local: '.claude/settings.local.json after this session',
			noFile: 'Not written: none of your answers saved a rule.',
			next: 'The next session in this repo',
			call: 'Tool call',
			decision: 'Decision'
		},
		de: {
			auto: 'Der Auto-Modus steht mir zur Verfügung (ergänzt „Yes, and switch to auto mode“)',
			proceed: 'Do you want to proceed?',
			status: {
				ran: 'läuft',
				approved: 'von dir freigegeben',
				refused: 'von dir abgelehnt',
				classifier: 'Klassifikator',
				notMade: 'nie gemacht'
			} as Record<Status, string>,
			comment: 'No, mit Kommentar (Tab)',
			esc: 'Esc drücken',
			session: 'Yes, für den Rest dieser Sitzung (Shift+Tab)',
			effect: {
				yes: 'Er läuft, dieses eine Mal. Derselbe Aufruf fragt beim nächsten Mal wieder.',
				yesSave: 'Er läuft, und Claude Code trägt {rules} in .claude/settings.local.json ein.',
				yesSession:
					'Er läuft. Die Freigabe gilt bis zum Ende der Sitzung; gespeichert wird nichts.',
				yesAuto:
					'Er läuft, und die Sitzung wechselt in den Auto-Modus: Ab hier prüft ein Klassifikator die Aufrufe statt dir.',
				no: 'Er läuft nicht, und Claude beendet den Zug.',
				noComment:
					'Er läuft nicht. Claude bekommt deinen Kommentar als Begründung und arbeitet weiter.',
				esc: 'Wie No ohne Kommentar: Er läuft nicht, und der Zug endet.'
			} as Record<Answer, string>,
			stopped: 'Hier kam Claude nie an: Der Zug endete bei deiner Antwort oben.',
			classifier: 'Die Sitzung ist jetzt im Auto-Modus: Der Klassifikator prüft diesen Aufruf.',
			statusBar: 'Statusleiste',
			local: '.claude/settings.local.json nach dieser Sitzung',
			noFile: 'Nicht geschrieben: Keine deiner Antworten hat eine Regel gespeichert.',
			next: 'Die nächste Sitzung in diesem Repo',
			call: 'Tool-Aufruf',
			decision: 'Entscheidung'
		}
	};
	const s = $derived(L[lang]);

	let answers = $state<Record<number, Answer>>({ ...defaultAnswers });
	let autoAvailable = $state(false);

	const played = $derived(play(calls, answers, env, autoAvailable));
	const rules = $derived(localRules(played.localFile));
	const next = $derived(
		nextSession.map((p) => ({ call: p.call, out: decide(p.call, rules, 'default', env) }))
	);

	const ruleText = (rules: string[]) => rules.map((r) => r.replace(/^Bash\((.*)\)$/, '$1'));

	function label(a: Answer, p: Prompt): string {
		switch (a) {
			case 'yes':
				return 'Yes';
			case 'yesSave':
				return `Yes, and don’t ask again for: ${ruleText(p.saves).join(', ')}`;
			case 'yesSession':
				return s.session;
			case 'yesAuto':
				return 'Yes, and switch to auto mode';
			case 'no':
				return 'No';
			case 'noComment':
				return s.comment;
			case 'esc':
				return s.esc;
		}
	}

	function decision(status: Status): string {
		return status === 'ran' || status === 'approved'
			? 'allow'
			: status === 'refused'
				? 'deny'
				: 'muted';
	}

	function reason(call: ToolCall, out: Outcome): string {
		const path = 'path' in call ? call.path : '';
		return t(lang, `perm.reason.${out.reason}` as MessageKey, { rule: out.rule?.text ?? '', path });
	}
</script>

<div class="lesson">
	<label class="toggle">
		<input type="checkbox" bind:checked={autoAvailable} />
		<span>{s.auto}</span>
	</label>

	<p class="prompt"><span aria-hidden="true">&gt;</span> {prompt[lang]}</p>

	<ol class="steps">
		{#each played.steps as step, i (i)}
			<li class={decision(step.status)}>
				<div class="row">
					<code>{callLabel(step.call)}</code>
					<span class="chip">{s.status[step.status]}</span>
				</div>
				{#if step.status === 'notMade'}
					<p>{s.stopped}</p>
				{:else if step.status === 'classifier'}
					<p>{s.classifier}</p>
				{:else if step.prompt}
					<fieldset class="dialog">
						<legend>{step.prompt.kind === 'bash' ? 'Bash command' : callLabel(step.call)}</legend>
						<p class="q">{s.proceed}</p>
						{#each step.prompt.answers as a (a)}
							<label class="opt">
								<input
									type="radio"
									name="{uid}-{i}"
									value={a}
									checked={step.answer === a}
									onchange={() => (answers = { ...answers, [i]: a })}
								/>
								<span>{label(a, step.prompt)}</span>
							</label>
						{/each}
					</fieldset>
					<p>
						{s.effect[step.answer!].replace('{rules}', step.effect!.saved.join(', '))}
					</p>
				{:else}
					<p>{reason(step.call, step.outcome)}</p>
				{/if}
			</li>
		{/each}
	</ol>

	{#if played.auto}
		<p class="bar">{s.statusBar}: <code>⏵⏵ auto mode on</code></p>
	{/if}

	<h3>{s.local}</h3>
	{#if played.localFile}
		<pre><code>{played.localFile}</code></pre>
	{:else}
		<p class="none">{s.noFile}</p>
	{/if}

	<h3 id="{uid}-next">{s.next}</h3>
	<ul class="next" aria-labelledby="{uid}-next">
		{#each next as { call, out }, i (i)}
			<li class={out.decision}>
				<div class="row">
					<code>{callLabel(call)}</code>
					<span class="chip">{t(lang, `perm.${out.decision}`)}</span>
				</div>
				<p>{reason(call, out)}</p>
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
	.toggle {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		font-size: 0.95rem;
	}
	.prompt {
		font-family: var(--mono);
		font-size: 0.92rem !important;
		margin: 0.75rem 0 1rem !important;
		padding: 0.45rem 0.75rem;
		border-left: 4px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.steps,
	.next {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.steps > li,
	.next > li {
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
	li > p {
		margin: 0.35rem 0 0 !important;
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
	.dialog {
		margin: 0.5rem 0 0;
		padding: 0.5rem 0.75rem 0.6rem;
		border: 1px solid var(--series-2);
		border-radius: 6px;
		background: var(--page);
		font-family: var(--mono);
		font-size: 0.86rem;
	}
	.dialog legend {
		font-weight: 700;
		padding: 0 0.3rem;
		word-break: break-all;
	}
	.q {
		margin: 0 0 0.35rem !important;
		font-size: 0.86rem !important;
	}
	.opt {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		padding: 0.1rem 0;
		cursor: pointer;
	}
	.bar,
	.none {
		font-size: 0.92rem !important;
		color: var(--ink-2);
		margin: 0.6rem 0 0 !important;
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
</style>
