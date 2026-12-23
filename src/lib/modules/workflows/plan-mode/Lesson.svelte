<!--
	Explore → plan → code → commit for couchette fares. The explore calls are decided in plan mode;
	the approval option you pick sets the mode for the code and commit calls. The settings are
	editable. Every outcome comes from sim/permissions (decide over sim/settings); this component only
	renders it.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { callLabel } from '#lib/sim/permissions/call.ts';
	import type { ToolCall } from '#lib/sim/permissions/types.ts';
	import { permissionRules, resolveSettings } from '#lib/sim/settings/resolve.ts';
	import Button from '#lib/ui/Button.svelte';
	import { statusBar } from '#lib/modules/permissions/modes/examples.ts';
	import {
		choices,
		code,
		commit,
		explore,
		plan,
		settings as original,
		task,
		type Choice,
		type Step
	} from './examples.ts';
	import { decideIn, modeAfter } from './play.ts';

	const lang = $derived(currentLang());

	const L = {
		en: {
			settings: 'lab/plan-mode.json (edit it)',
			reset: 'Reset',
			broken: 'This isn’t valid JSON, so Claude Code skips the whole file: no allow rule applies.',
			prompt: 'Your prompt',
			explore: '1 · Explore',
			plan: '2 · Plan',
			planIntro: 'Claude presents its plan and asks how to go on:',
			choice: 'Your answer',
			code: '3 · Code',
			commit: '4 · Commit',
			still:
				'Claude stays in plan mode and revises the plan with you. If it tried these calls now:',
			status: 'Status bar'
		},
		de: {
			settings: 'lab/plan-mode.json (bearbeitbar)',
			reset: 'Zurücksetzen',
			broken:
				'Das ist kein gültiges JSON, also überspringt Claude Code die ganze Datei: keine Allow-Regel gilt.',
			prompt: 'Dein Prompt',
			explore: '1 · Erkunden',
			plan: '2 · Planen',
			planIntro: 'Claude legt seinen Plan vor und fragt, wie es weitergeht:',
			choice: 'Deine Antwort',
			code: '3 · Coden',
			commit: '4 · Committen',
			still:
				'Claude bleibt im Plan-Modus und überarbeitet den Plan mit dir. Würde es diese Aufrufe jetzt versuchen:',
			status: 'Statusleiste'
		}
	};
	const s = $derived(L[lang]);

	let text = $state(original);
	let choice = $state<Choice>('autoAccept');

	const resolved = $derived(resolveSettings({ cli: text }));
	const broken = $derived(resolved.ignored.some((i) => i.reason === 'brokenFile'));
	const rules = $derived(permissionRules(resolved));
	const after = $derived(modeAfter(choice));

	function rows(steps: Step[], phase: 'explore' | 'after') {
		return steps.map((st) => ({
			id: st.id,
			call: st.call,
			out: decideIn(st.call, rules, phase, choice)
		}));
	}
	const exploreRows = $derived(rows(explore, 'explore'));
	const codeRows = $derived(rows(code, 'after'));
	const commitRows = $derived(rows(commit, 'after'));

	function reason(call: ToolCall, r: string, rule?: string) {
		const path = 'path' in call ? call.path : '';
		return t(lang, `perm.reason.${r}` as MessageKey, { rule: rule ?? '', path });
	}

	/** Backticked spans of a plan line as code. */
	const parts = (line: string) => line.split('`').map((p, i) => ({ code: i % 2 === 1, p }));
</script>

{#snippet calls(list: ReturnType<typeof rows>)}
	<ul class="why">
		{#each list as r (r.id)}
			<li class={r.out.decision}>
				<div class="row">
					<code>{callLabel(r.call)}</code>
					<span class="chip">{t(lang, `perm.${r.out.decision}`)}</span>
				</div>
				<p>{reason(r.call, r.out.reason, r.out.rule?.text)}</p>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="lesson">
	<div class="editor">
		<label for="plan-json">{s.settings}</label>
		<textarea id="plan-json" bind:value={text} spellcheck="false" rows="7"></textarea>
		<div class="actions">
			<Button onclick={() => (text = original)} disabled={text === original}>{s.reset}</Button>
		</div>
		{#if broken}<p class="warn" role="status">{s.broken}</p>{/if}
		<p class="you"><span>{s.prompt}</span> “{task.prompt}”</p>
	</div>

	<div class="phases">
		<section aria-labelledby="pm-explore">
			<h3 id="pm-explore">{s.explore}</h3>
			<p class="status">{s.status}: <code>{statusBar.plan}</code></p>
			{@render calls(exploreRows)}
		</section>

		<section aria-labelledby="pm-plan">
			<h3 id="pm-plan">{s.plan}</h3>
			<p>{s.planIntro}</p>
			<ol class="plan">
				{#each plan[lang] as line, i (i)}
					<li>
						{#each parts(line) as part, j (j)}{#if part.code}<code>
									{part.p}
								</code>{:else}{part.p}{/if}{/each}
					</li>
				{/each}
			</ol>
			<fieldset class="prompt">
				<legend>{s.choice}</legend>
				{#each choices as c (c.id)}
					<label>
						<input type="radio" name="pm-choice" value={c.id} bind:group={choice} />
						<span>{c.label}</span>
					</label>
				{/each}
			</fieldset>
		</section>

		<section aria-labelledby="pm-code">
			<h3 id="pm-code">{s.code}</h3>
			<p class="status">{s.status}: <code>{statusBar[after]}</code></p>
			{#if choice === 'keepPlanning'}<p class="note">{s.still}</p>{/if}
			{@render calls(codeRows)}
		</section>

		<section aria-labelledby="pm-commit">
			<h3 id="pm-commit">{s.commit}</h3>
			{@render calls(commitRows)}
		</section>
	</div>
</div>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		gap: 1.25rem;
		margin: 1.5rem 0;
		align-items: start;
	}
	@media (max-width: 900px) {
		.lesson {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	label[for],
	h3 {
		display: block;
		font-weight: 600;
		font-size: 0.95rem;
		margin: 0 0 0.4rem;
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.8rem;
		line-height: 1.45;
		padding: 0.6rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-2);
		color: var(--ink);
		resize: vertical;
	}
	.actions {
		margin-top: 0.4rem;
	}
	.warn {
		color: var(--critical);
		font-size: 0.9rem;
	}
	.you {
		margin-top: 1rem !important;
		font-size: 0.92rem !important;
	}
	.you span {
		display: block;
		font-weight: 600;
	}
	.phases {
		display: grid;
		gap: 1rem;
	}
	section {
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface);
	}
	section p {
		margin: 0 0 0.5rem !important;
		font-size: 0.92rem !important;
	}
	.status,
	.note {
		color: var(--ink-2);
	}
	.plan {
		margin: 0 0 0.6rem;
		padding-left: 1.3rem;
		font-size: 0.92rem;
	}
	.prompt {
		border: 1px solid var(--series-2);
		border-radius: 6px;
		padding: 0.4rem 0.7rem 0.5rem;
		margin: 0;
		display: grid;
		gap: 0.25rem;
	}
	.prompt legend {
		font-weight: 600;
		font-size: 0.88rem;
		padding: 0 0.3rem;
	}
	.prompt label {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		font-size: 0.92rem;
		cursor: pointer;
	}
	.why {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.why > li {
		--c: var(--muted);
		border-left: 4px solid var(--c);
		background: color-mix(in srgb, var(--c) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
		padding: 0.45rem 0.75rem;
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
	.why .row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.chip {
		display: inline-block;
		font-size: 0.78rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		color: var(--ink);
	}
	.why .row code {
		word-break: break-all;
		font-size: 0.8rem;
	}
	.why p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.9rem !important;
		color: var(--ink-2);
	}
</style>
