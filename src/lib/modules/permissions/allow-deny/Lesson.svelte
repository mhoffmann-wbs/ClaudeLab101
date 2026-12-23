<!--
	The rule tester: the Night Train project settings (editable), a permission mode, and tool calls
	Claude might make. Every outcome comes from sim/permissions; this component only renders it.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { decide } from '#lib/sim/permissions/decide.ts';
	import { rulesOf } from '#lib/sim/permissions/rules.ts';
	import {
		modes,
		type Env,
		type Mode,
		type Outcome,
		type ToolCall
	} from '#lib/sim/permissions/types.ts';
	import { scenarios, settings as original } from './examples.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const lang = $derived(currentLang());

	const L = {
		en: {
			settings: '.claude/settings.json (edit it)',
			reset: 'Reset',
			mode: 'Permission mode',
			calls: 'Tool calls Claude might make',
			yours: 'Your own Bash command',
			yoursPlaceholder: 'e.g. npm run lint',
			invalid: 'This isn’t valid JSON yet, so the rules from before still apply:',
			noPermissions: 'There is no "permissions" object, so no rule applies.'
		},
		de: {
			settings: '.claude/settings.json (bearbeitbar)',
			reset: 'Zurücksetzen',
			mode: 'Berechtigungsmodus',
			calls: 'Tool-Aufrufe, die Claude machen könnte',
			yours: 'Dein eigener Bash-Befehl',
			yoursPlaceholder: 'z. B. npm run lint',
			invalid: 'Das ist noch kein gültiges JSON, also gelten noch die Regeln von vorher:',
			noPermissions: 'Es gibt kein "permissions"-Objekt, also greift keine Regel.'
		}
	};
	const s = $derived(L[lang]);

	let text = $state(original);
	let mode = $state<Mode>('default');
	let own = $state('');

	let lastGood = { allow: [] as string[], ask: [] as string[], deny: [] as string[] };
	const parsed = $derived.by(() => {
		try {
			const json = JSON.parse(text) as { permissions?: typeof lastGood };
			lastGood = json.permissions ?? { allow: [], ask: [], deny: [] };
			return { ok: true as const, permissions: lastGood, missing: !json.permissions };
		} catch (e) {
			return { ok: false as const, permissions: lastGood, error: (e as Error).message };
		}
	});
	const rules = $derived(rulesOf(parsed.permissions, 'project'));

	const calls = $derived<ToolCall[]>([
		...scenarios.map((sc) => sc.call),
		...(own.trim() ? [{ tool: 'Bash', command: own.trim() } as ToolCall] : [])
	]);
	const outcomes = $derived(calls.map((call) => ({ call, out: decide(call, rules, mode, env) })));

	function label(call: ToolCall): string {
		if ('command' in call) return `Bash(${call.command})`;
		if ('path' in call) return `${call.tool}(${call.path})`;
		if ('url' in call) return `WebFetch(${call.url})`;
		return call.tool;
	}

	function reason(call: ToolCall, out: Outcome): string {
		const path = 'path' in call ? call.path : '';
		return t(lang, `perm.reason.${out.reason}` as MessageKey, { rule: out.rule?.text ?? '', path });
	}

	function partNote(by: NonNullable<Outcome['parts']>[number]['allowedBy']): string {
		if (!by) return t(lang, 'perm.partNeeds');
		if (by === 'readOnly') return t(lang, 'perm.partReadOnly');
		if (by === 'acceptEdits') return t(lang, 'perm.partAcceptEdits');
		return t(lang, 'perm.partByRule', { rule: by.text });
	}
</script>

<div class="lesson">
	<div class="settings">
		<div class="head">
			<label for="perm-settings">{s.settings}</label>
			<button
				type="button"
				class="small"
				onclick={() => (text = original)}
				disabled={text === original}
			>
				{s.reset}
			</button>
		</div>
		<textarea id="perm-settings" bind:value={text} rows="8" spellcheck="false"></textarea>
		{#if !parsed.ok}
			<p class="warn" role="status">{s.invalid} <code>{parsed.error}</code></p>
		{:else if parsed.missing}
			<p class="warn" role="status">{s.noPermissions}</p>
		{/if}
	</div>

	<div class="mode">
		<SegmentedControl
			label={s.mode}
			options={modes.filter((m) => m !== 'plan').map((m) => ({ value: m, label: m }))}
			bind:value={mode}
		/>
	</div>

	<h3>{s.calls}</h3>
	<ul class="calls">
		{#each outcomes as { call, out }, i (i)}
			<li class={out.decision}>
				<div class="row">
					<code class="call">{label(call)}</code>
					<span class="chip">{t(lang, `perm.${out.decision}`)}</span>
				</div>
				<p class="why">{reason(call, out)}</p>
				{#if out.unparseable}
					<p class="why">{t(lang, 'perm.unparseable')}</p>
				{:else if out.parts && out.parts.length > 1}
					<ol class="parts">
						{#each out.parts as part, j (j)}
							<li class:open={!part.allowedBy}>
								<code>{part.text}</code> · {partNote(part.allowedBy)}
							</li>
						{/each}
					</ol>
				{/if}
			</li>
		{/each}
	</ul>

	<label class="own">
		<span>{s.yours}</span>
		<input type="text" bind:value={own} placeholder={s.yoursPlaceholder} spellcheck="false" />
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
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.35rem;
	}
	.head label {
		font-family: var(--mono);
		font-size: 0.9rem;
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.9rem;
		line-height: 1.45;
		padding: 0.6rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
		resize: vertical;
	}
	.warn {
		font-size: 0.9rem !important;
		color: var(--ink-2);
		margin: 0.35rem 0 0;
	}
	.mode {
		margin: 1rem 0 0.5rem;
		overflow-x: auto;
	}
	h3 {
		font-size: 1rem;
		margin: 1rem 0 0.5rem;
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
	.calls > li.allow {
		--c: var(--good);
	}
	.calls > li.ask {
		--c: var(--series-2);
	}
	.calls > li.deny {
		--c: var(--critical);
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.call {
		word-break: break-all;
	}
	.chip {
		font-size: 0.8rem;
		font-weight: 700;
		padding: 0.05rem 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--c);
		color: var(--ink);
		white-space: nowrap;
	}
	.why {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
		color: var(--ink-2);
	}
	.parts {
		margin: 0.3rem 0 0;
		padding-left: 1.25rem;
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	.parts li.open {
		color: var(--ink);
		font-weight: 600;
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
</style>
