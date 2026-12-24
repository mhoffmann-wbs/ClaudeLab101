<!--
	The project's permission rules for the timetable and tickets servers (editable), a permission mode,
	and the MCP calls Claude might make, one of them marked requiresUserInteraction by its server.
	Every outcome comes from play.ts (sim/permissions); this component only renders it.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { modes, type Mode, type Outcome, type ToolCall } from '#lib/sim/permissions/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { settings as original } from './examples.ts';
	import { permissionsOf, play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			settings: '.claude/settings.json (edit it)',
			reset: 'Reset',
			mode: 'Permission mode',
			calls: 'MCP calls Claude might make',
			marked: 'the server marks it requiresUserInteraction',
			invalid: 'This isn’t valid JSON yet, so no rule applies.',
			skipped: 'Skipped at load (the invalid-settings dialog lists it)',
			decision: { allow: 'runs', ask: 'asks', deny: 'refused' }
		},
		de: {
			settings: '.claude/settings.json (bearbeitbar)',
			reset: 'Zurücksetzen',
			mode: 'Berechtigungsmodus',
			calls: 'MCP-Aufrufe, die Claude machen könnte',
			marked: 'der Server markiert es mit requiresUserInteraction',
			invalid: 'Das ist noch kein gültiges JSON, also greift keine Regel.',
			skipped: 'Beim Laden übersprungen (der Dialog für ungültige Einstellungen nennt sie)',
			decision: { allow: 'läuft', ask: 'fragt', deny: 'abgelehnt' }
		}
	};
	const s = $derived(L[lang]);

	let text = $state(original);
	let mode = $state<Mode>('default');

	const valid = $derived(permissionsOf(text) !== undefined);
	const r = $derived(play(text, mode));

	function label(call: ToolCall): string {
		const args = Object.entries(call.input ?? {})
			.map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
			.join(', ');
		return `${call.tool}(${args})`;
	}
	function reason(out: Outcome): string {
		return t(lang, `perm.reason.${out.reason}` as MessageKey, {
			rule: out.rule?.text ?? '',
			path: ''
		});
	}
</script>

<div class="lesson">
	<div class="settings">
		<label for="mcp-perm-settings">{s.settings}</label>
		<textarea id="mcp-perm-settings" bind:value={text} rows="7" spellcheck="false"></textarea>
		<div class="row">
			<Button onclick={() => (text = original)} disabled={text === original}>{s.reset}</Button>
		</div>
		{#if !valid}
			<p class="warn" role="status">{s.invalid}</p>
		{/if}
		{#if r.read.skipped.length}
			<p class="warn" role="status">
				{s.skipped}:
				{#each r.read.skipped as sk (sk.kind + sk.text)}<code class="rule">{sk.text}</code>{/each}
			</p>
		{/if}
	</div>

	<SegmentedControl
		label={s.mode}
		options={modes.map((m) => ({ value: m, label: m }))}
		bind:value={mode}
	/>

	<h3>{s.calls}</h3>
	<ul class="calls">
		{#each r.outcomes as { sc, out } (sc.id)}
			<li class={out.decision}>
				<div class="head">
					<code>{label(sc.call)}</code>
					<span class="badge">{s.decision[out.decision]}</span>
				</div>
				{#if 'requiresUserInteraction' in sc.call && sc.call.requiresUserInteraction}
					<p class="marked">{s.marked}</p>
				{/if}
				<p>{reason(out)}</p>
			</li>
		{/each}
	</ul>
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		display: grid;
		gap: 0.8rem;
	}
	label[for] {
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
		hyphens: manual;
	}
	.row {
		margin: 0.4rem 0 0;
	}
	.warn {
		color: var(--critical);
		font-size: 0.9rem !important;
		margin: 0.4rem 0 0 !important;
	}
	.rule {
		margin-left: 0.4rem;
	}
	h3 {
		margin: 0.4rem 0 0;
		font-size: 1rem;
	}
	.calls {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.5rem;
	}
	.calls li {
		--c: var(--good);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.5rem 0.8rem;
	}
	.calls li.ask {
		--c: var(--series-2);
	}
	.calls li.deny {
		--c: var(--critical);
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.badge {
		font-weight: 600;
		font-size: 0.88rem;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.calls p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
	}
	.marked {
		color: var(--ink-2);
	}
</style>
