<!--
	The Config Lab's "why" panel for one call: the decision, the reason, the steps of the check with
	the one that decided, the rule and its file, the PreToolUse hooks, the mode, what was ignored, and
	the instruction files in context. Renders a ScenarioRecord only (lib/lab/run.ts).
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { callLabel } from '#lib/sim/permissions/call.ts';
	import { levelFile } from '#lib/sim/settings/resolve.ts';
	import type { Source } from '#lib/sim/permissions/types.ts';
	import { shortPath } from './files.ts';
	import type { ScenarioRecord } from './run.ts';
	import type { Setup } from './setup.ts';
	import { whySteps } from './why.ts';

	let { record, setup }: { record: ScenarioRecord; setup: Pick<Setup, 'cwd' | 'home'> } = $props();

	const lang = $derived(currentLang());
	const L = {
		en: {
			steps: 'Path through the check',
			passed: 'no match',
			decided: 'decides',
			notReached: 'not reached',
			ruleIn: 'Rule {rule} in {file} ({level}).',
			parts: 'Each part of the command',
			checkedAs: 'The hook changed the input; the rules checked {call}.',
			hooks: 'PreToolUse hooks',
			noHooks: 'No PreToolUse hook is configured.',
			runs: 'runs',
			returns: 'exit {exit}',
			skipped: 'skipped: {why}',
			mode: 'Mode',
			modeFlag: '{mode}, from --permission-mode',
			modeFile: '{mode}, from {file}',
			modeDefault: '{mode}: no file sets a mode',
			modeUnmodelled: '{value} in {file} isn’t simulated here, so the lab starts in default.',
			lost: 'Ignored or overridden, and it matters here',
			overriddenBy: 'overridden by {file}',
			memory: 'Instructions in context',
			atLaunch: 'at launch',
			onTouch: 'once Claude touches {file}',
			importedBy: 'imported by {file}',
			notLoaded: 'not loaded: {why}'
		},
		de: {
			steps: 'Weg durch die Prüfung',
			passed: 'kein Treffer',
			decided: 'entscheidet',
			notReached: 'nicht erreicht',
			ruleIn: 'Regel {rule} in {file} ({level}).',
			parts: 'Jeder Teil des Befehls',
			checkedAs: 'Der Hook hat die Eingabe geändert; die Regeln prüften {call}.',
			hooks: 'PreToolUse-Hooks',
			noHooks: 'Es ist kein PreToolUse-Hook eingerichtet.',
			runs: 'läuft',
			returns: 'Exit {exit}',
			skipped: 'übersprungen: {why}',
			mode: 'Modus',
			modeFlag: '{mode}, von --permission-mode',
			modeFile: '{mode}, aus {file}',
			modeDefault: '{mode}: keine Datei setzt einen Modus',
			modeUnmodelled:
				'{value} in {file} wird hier nicht simuliert, also startet das Lab im Modus default.',
			lost: 'Ignoriert oder überschrieben, und das zählt hier',
			overriddenBy: 'überschrieben von {file}',
			memory: 'Anweisungen im Kontext',
			atLaunch: 'beim Start',
			onTouch: 'sobald Claude {file} anfasst',
			importedBy: 'importiert von {file}',
			notLoaded: 'nicht geladen: {why}'
		}
	};
	const s = $derived(L[lang]);
	const fill = (text: string, vars: Record<string, string | number>) =>
		text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
	const short = (p: string) => shortPath(setup, p);
	const level = (l: Source) => t(lang, `settings.level.${l}`);
	const fileOf = (l: Source) => levelFile[l];

	const reason = $derived.by(() => {
		const r = record.reason;
		if (r === 'hookDeny' || r === 'hookAsk' || r === 'hookAllow') return t(lang, `lab.reason.${r}`);
		const call = record.outcome.call;
		return t(lang, `perm.reason.${r}` as MessageKey, {
			rule: record.rule?.text ?? '',
			path: 'path' in call ? call.path : ''
		});
	});
	const steps = $derived(whySteps(record.reason));
	const parts = $derived(record.outcome.rules.parts ?? []);
	const changedCall = $derived(callLabel(record.outcome.call) !== callLabel(record.call));
	const modeText = $derived.by(() => {
		const mode = record.mode;
		if (record.modeUnmodelled && record.modeFrom !== 'flag' && record.modeFrom !== 'default')
			return fill(s.modeUnmodelled, {
				value: record.modeUnmodelled,
				file: fileOf(record.modeFrom)
			});
		if (record.modeFrom === 'flag') return fill(s.modeFlag, { mode });
		if (record.modeFrom === 'default') return fill(s.modeDefault, { mode });
		return fill(s.modeFile, { mode, file: fileOf(record.modeFrom) });
	});
	const lost = $derived([
		...record.ignored.map((i) => ({
			source: i.source,
			what: i.path ? `${i.path}${i.value !== undefined ? ` ${JSON.stringify(i.value)}` : ''}` : '',
			why: t(lang, `settings.ignored.${i.reason}`)
		})),
		...record.overridden.map((o) => ({
			source: o.source,
			what: `${o.path} ${JSON.stringify(o.value)}`,
			why: fill(s.overriddenBy, { file: fileOf(o.by) })
		}))
	]);
	const partText = (p: (typeof parts)[number]) =>
		p.allowedBy === undefined
			? t(lang, 'perm.partNeeds')
			: p.allowedBy === 'readOnly'
				? t(lang, 'perm.partReadOnly')
				: p.allowedBy === 'acceptEdits'
					? t(lang, 'perm.partAcceptEdits')
					: t(lang, 'perm.partByRule', { rule: p.allowedBy.text });
</script>

<section class="why {record.decision}">
	<div aria-live="polite">
		<div class="head">
			<code>{callLabel(record.call)}</code>
			<span class="chip">{t(lang, `perm.${record.decision}`)}</span>
		</div>
		<p class="reason">{reason}</p>
	</div>
	{#if record.rule}
		<p class="rule">
			{fill(s.ruleIn, {
				rule: record.rule.text,
				file: record.rule.file,
				level: level(record.rule.source)
			})}
		</p>
	{/if}
	{#if changedCall}<p class="note">
			{fill(s.checkedAs, { call: callLabel(record.outcome.call) })}
		</p>{/if}

	{#if parts.length > 1}
		<h3>{s.parts}</h3>
		<ol class="parts">
			{#each parts as p, i (i)}
				<li class:open={p.allowedBy === undefined}>
					<code>{p.text}</code> <span>{partText(p)}</span>
				</li>
			{/each}
		</ol>
	{/if}

	<h3>{s.steps}</h3>
	<ol class="steps">
		{#each steps as st (st.id)}
			<li class={st.state} aria-current={st.state === 'decided' ? 'step' : undefined}>
				<span class="name">{t(lang, `lab.step.${st.id}`)}</span>
				<span class="state">{s[st.state]}</span>
			</li>
		{/each}
	</ol>

	<h3>{s.hooks}</h3>
	{#if record.hooks.runs.length + record.hooks.skipped.length === 0}
		<p class="note">{s.noHooks}</p>
	{:else}
		<ul class="list">
			{#each record.hooks.runs as h, i (i)}
				<li>
					<code>{h.handler.command}</code>
					<span class="meta">{h.source ? level(h.source) : ''}</span>
					<span>{s.runs}, {fill(s.returns, { exit: record.hookResults[i].exit })}</span>
				</li>
			{/each}
			{#each record.hooks.skipped as h, i (i)}
				<li class="off">
					<code>{h.handler.command}</code>
					<span class="meta">{h.source ? level(h.source) : ''}</span>
					<span>
						{fill(s.skipped, {
							why: t(lang, `lab.hookSkip.${h.reason}`, { tool: record.call.tool })
						})}
					</span>
				</li>
			{/each}
		</ul>
		{#each record.hookEffect.reasons as text, i (i)}
			<blockquote>{text}</blockquote>
		{/each}
	{/if}

	<h3>{s.mode}</h3>
	<p class="note">{modeText}</p>

	{#if lost.length}
		<h3>{s.lost}</h3>
		<ul class="list">
			{#each lost as l, i (i)}
				<li class="off">
					<span class="meta">{fileOf(l.source)}</span>
					{#if l.what}<code>{l.what}</code>{/if}
					<span>{l.why}</span>
				</li>
			{/each}
		</ul>
	{/if}

	<h3>{s.memory}</h3>
	<ul class="list">
		{#each record.memory.loaded as m (m.path)}
			<li>
				<code>{short(m.path)}</code>
				<span class="meta">
					{#if m.importedBy}{fill(s.importedBy, { file: short(m.importedBy) })}
					{:else if m.trigger}{fill(s.onTouch, { file: short(m.trigger.path) })}
					{:else}{s.atLaunch}{/if}
				</span>
			</li>
		{/each}
		{#each record.memory.skipped as m (m.path)}
			<li class="off">
				<code>{short(m.path)}</code>
				<span class="meta">
					{fill(s.notLoaded, { why: t(lang, `lab.memorySkip.${m.reason}`) })}
				</span>
			</li>
		{/each}
	</ul>
</section>

<style>
	.why {
		--c: var(--muted);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 0 var(--radius) var(--radius) 0;
		background: var(--surface);
		padding: 0.75rem 1rem;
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
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.head code {
		word-break: break-all;
		font-size: 0.95rem;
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
	.reason {
		margin: 0.4rem 0 0;
	}
	.rule,
	.note {
		margin: 0.3rem 0 0;
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	h3 {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-2);
		margin: 1rem 0 0.35rem;
	}
	ol,
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.9rem;
	}
	.steps {
		counter-reset: step;
		display: grid;
		gap: 2px;
	}
	.steps li {
		counter-increment: step;
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.2rem 0.5rem;
		border-radius: 4px;
	}
	.steps li::before {
		content: counter(step);
		min-width: 1.2rem;
		color: var(--ink-2);
	}
	.steps .name {
		flex: 1;
	}
	.steps .state {
		font-size: 0.8rem;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.steps .decided {
		background: color-mix(in srgb, var(--c) 16%, var(--surface));
		outline: 1px solid var(--c);
		font-weight: 600;
	}
	.steps .decided .state {
		color: var(--ink);
	}
	.steps .notReached .name {
		color: var(--ink-2);
	}
	.list li,
	.parts li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.6rem;
		padding: 0.15rem 0;
	}
	.list code,
	.parts code {
		overflow-wrap: anywhere;
	}
	.meta {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.off code {
		text-decoration: line-through;
		text-decoration-color: var(--ink-2);
	}
	.parts .open span {
		font-weight: 600;
	}
	blockquote {
		margin: 0.35rem 0 0;
		padding: 0.3rem 0.6rem;
		border-left: 3px solid var(--c);
		font-size: 0.88rem;
		color: var(--ink-2);
	}
</style>
