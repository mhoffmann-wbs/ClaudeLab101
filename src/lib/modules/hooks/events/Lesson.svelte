<!--
	Which hooks run when: the module's hooks settings (editable) and moments of a Night Train session.
	For each moment, the events it fires and per handler whether it runs or why it is skipped. Every
	outcome comes from sim/hooks (selectHooks over sim/settings); this component only renders it.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { hookConfig } from '#lib/sim/hooks/config.ts';
	import { selectHooks } from '#lib/sim/hooks/run.ts';
	import { callLabel } from '#lib/sim/permissions/call.ts';
	import type { Env } from '#lib/sim/permissions/types.ts';
	import { resolveSettings } from '#lib/sim/settings/resolve.ts';
	import Button from '#lib/ui/Button.svelte';
	import { moments, settings as original } from './examples.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const lang = $derived(currentLang());

	const L = {
		en: {
			settings: 'lab/hooks.json (edit it)',
			reset: 'Reset',
			broken: 'This isn’t valid JSON, so Claude Code skips the whole file: no hook runs.',
			moments: 'Moments of a session',
			runs: 'runs',
			none: 'no hook configured',
			moment: {
				startup: 'You start claude',
				prompt: 'You send a prompt',
				stop: 'Claude finishes its turn',
				compact: 'The context is compacted'
			} as Record<string, string>
		},
		de: {
			settings: 'lab/hooks.json (bearbeitbar)',
			reset: 'Zurücksetzen',
			broken:
				'Das ist kein gültiges JSON, also überspringt Claude Code die ganze Datei: kein Hook läuft.',
			moments: 'Momente einer Sitzung',
			runs: 'läuft',
			none: 'kein Hook eingerichtet',
			moment: {
				startup: 'Du startest claude',
				prompt: 'Du schickst einen Prompt',
				stop: 'Claude beendet seinen Zug',
				compact: 'Der Kontext wird komprimiert'
			} as Record<string, string>
		}
	};
	const s = $derived(L[lang]);

	let text = $state(original);
	const resolved = $derived(resolveSettings({ cli: text }));
	const broken = $derived(resolved.ignored.some((i) => i.reason === 'brokenFile'));
	const config = $derived(hookConfig(resolved));

	/** A handler's command, shortened to the script name where there is one. */
	const short = (command: string) => command.match(/hooks\/([\w.-]+)$/)?.[1] ?? command;

	const rows = $derived(
		moments.map((m) => ({
			id: m.id,
			label: m.call ? callLabel(m.call) : s.moment[m.id],
			tool: m.call?.tool ?? '',
			fires: m.fires.map((f) => ({
				event: f.event,
				sel: selectHooks(config, f.event, f.trigger, env)
			}))
		}))
	);
	const why = (reason: string, tool: string) =>
		t(lang, `lab.hookSkip.${reason}` as MessageKey, { tool });
</script>

<div class="lesson">
	<div class="editor">
		<label for="hooks-json">{s.settings}</label>
		<textarea id="hooks-json" bind:value={text} spellcheck="false" rows="22"></textarea>
		<div class="row">
			<Button onclick={() => (text = original)} disabled={text === original}>{s.reset}</Button>
		</div>
		{#if broken}<p class="warn" role="status">{s.broken}</p>{/if}
	</div>

	<div>
		<h3>{s.moments}</h3>
		<ol class="moments">
			{#each rows as row (row.id)}
				<li>
					<p class="what">
						{#if row.tool}<code>{row.label}</code>{:else}{row.label}{/if}
					</p>
					{#each row.fires as f (f.event)}
						<div class="event">
							<span class="name">{f.event}</span>
							<ul>
								{#each f.sel.runs as h, i (i)}
									<li class="run"><code>{short(h.handler.command)}</code> {s.runs}</li>
								{/each}
								{#each f.sel.skipped as h, i (i)}
									<li class="skip">
										<code>{short(h.handler.command)}</code>
										{why(h.reason, row.tool)}
									</li>
								{/each}
								{#if !f.sel.runs.length && !f.sel.skipped.length}
									<li class="empty">{s.none}</li>
								{/if}
							</ul>
						</div>
					{/each}
				</li>
			{/each}
		</ol>
	</div>
</div>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem;
		margin: 1.5rem 0;
		align-items: start;
	}
	@media (max-width: 900px) {
		.lesson {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	label,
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
	.row {
		margin-top: 0.4rem;
	}
	.warn {
		color: var(--critical);
		font-size: 0.9rem;
	}
	.moments {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.6rem;
	}
	.moments > li {
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface);
	}
	.what {
		margin: 0 0 0.3rem;
		font-weight: 600;
	}
	.event {
		display: grid;
		grid-template-columns: 9.5rem minmax(0, 1fr);
		gap: 0.5rem;
		font-size: 0.88rem;
	}
	.name {
		font-family: var(--mono);
		font-size: 0.8rem;
		color: var(--ink-2);
		padding-top: 0.1rem;
	}
	.event ul {
		list-style: none;
		padding: 0;
		margin: 0 0 0.25rem;
	}
	.run {
		color: var(--good);
		font-weight: 600;
	}
	.run code {
		color: var(--ink);
	}
	.skip,
	.empty {
		color: var(--ink-2);
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	@media (max-width: 500px) {
		.event {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}
	}
</style>
