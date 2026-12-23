<!--
	The settings stack: one editable file per level, highest precedence on top. Below it, what the files
	add up to (each value and rule with the level it came from), what was overridden or ignored and why,
	and what the Night Train calls get from the merged rules. Every outcome comes from sim/settings and
	sim/permissions.
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { decide } from '#lib/sim/permissions/decide.ts';
	import type { Env, Outcome, Source, ToolCall } from '#lib/sim/permissions/types.ts';
	import {
		levelFile,
		levels,
		permissionRules,
		resolveSettings,
		valueAt,
		type IgnoreReason,
		type Json
	} from '#lib/sim/settings/resolve.ts';
	import { files, rows } from './examples.ts';
	import { startMode, startModeFrom } from './mode.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const uid = $props.id();
	const lang = $derived(currentLang());

	const L = {
		en: {
			stack: 'The settings files of one session, highest precedence on top',
			level: {
				managed: 'Managed',
				cli: 'Command line',
				local: 'Project local',
				project: 'Shared project',
				user: 'User'
			},
			empty: 'no file',
			reset: 'Reset all files',
			trusted: 'You have trusted the sleeper folder',
			effective: 'In effect',
			none: 'Nothing: no file sets a key.',
			lost: 'Overridden or ignored',
			nothingLost: 'Nothing: every value applies.',
			overriddenBy: 'overridden by {by}',
			restrictive: '{by} sets the restrictive true, which holds',
			reason: {
				brokenFile: 'not valid JSON, so nothing in this file applies',
				invalidRule: 'not a valid rule: skipped, the rest of the file applies',
				notFromProject: 'project and local settings can’t set this value',
				waitsForTrust: 'waits until you trust the folder',
				managedRulesOnly: 'managed settings allow only their own rules'
			} satisfies Record<IgnoreReason, string>,
			calls: 'What the calls get',
			mode: 'The session starts in {mode}',
			modeFrom: 'set in {file}',
			modeDefault: 'no file sets a mode that applies',
			ruleFrom: 'Rule from {file}.'
		},
		de: {
			stack: 'Die Einstellungsdateien einer Sitzung, höchster Rang oben',
			level: {
				managed: 'Verwaltet',
				cli: 'Kommandozeile',
				local: 'Projekt lokal',
				project: 'Geteiltes Projekt',
				user: 'Benutzer'
			},
			empty: 'keine Datei',
			reset: 'Alle Dateien zurücksetzen',
			trusted: 'Du hast dem Ordner sleeper vertraut',
			effective: 'Was gilt',
			none: 'Nichts: keine Datei setzt einen Schlüssel.',
			lost: 'Überschrieben oder ignoriert',
			nothingLost: 'Nichts: jeder Wert gilt.',
			overriddenBy: 'überschrieben von der Ebene {by}',
			restrictive: 'die Ebene {by} setzt das strengere true, und das hält',
			reason: {
				brokenFile: 'kein gültiges JSON, also gilt nichts aus dieser Datei',
				invalidRule: 'keine gültige Regel: übersprungen, der Rest der Datei gilt',
				notFromProject: 'Projekt- und lokale Einstellungen können diesen Wert nicht setzen',
				waitsForTrust: 'wartet, bis du dem Ordner vertraust',
				managedRulesOnly: 'die verwalteten Einstellungen lassen nur ihre eigenen Regeln zu'
			} satisfies Record<IgnoreReason, string>,
			calls: 'Was die Aufrufe bekommen',
			mode: 'Die Sitzung startet im Modus {mode}',
			modeFrom: 'gesetzt in {file}',
			modeDefault: 'keine Datei setzt einen Modus, der gilt',
			ruleFrom: 'Regel aus {file}.'
		}
	};
	const s = $derived(L[lang]);

	const blank = Object.fromEntries(levels.map((l) => [l, files[l] ?? ''])) as Record<
		Source,
		string
	>;
	let texts = $state({ ...blank });
	let trusted = $state(true);
	const changed = $derived(levels.some((l) => texts[l] !== blank[l]));

	const resolved = $derived(resolveSettings(texts, { trusted }));
	const mode = $derived(startMode(resolved));
	const modeFrom = $derived(startModeFrom(resolved));
	const rules = $derived(permissionRules(resolved));
	const outcomes = $derived(
		rows.map((r) => ({ call: r.call, out: decide(r.call, rules, mode, env) }))
	);

	const show = (v: Json | undefined) => JSON.stringify(v);
	const name = (l: Source) => `${levelFile[l]} (${s.level[l]})`;

	/** Every value in effect, single values and list entries, with its level. */
	const effective = $derived([
		...Object.entries(resolved.from).map(([path, source]) => ({
			path,
			value: show(valueAt(resolved, path)),
			source
		})),
		...Object.entries(resolved.entriesFrom).flatMap(([path, sources]) =>
			sources.map((source, i) => ({
				path,
				value: show((valueAt(resolved, path) as Json[])[i]),
				source
			}))
		)
	]);

	const lost = $derived([
		...resolved.overridden.map((o) => ({
			source: o.source,
			path: o.path,
			value: show(o.value),
			why: (o.restrictive ? s.restrictive : s.overriddenBy).replace('{by}', s.level[o.by])
		})),
		...resolved.ignored.map((i) => ({
			source: i.source,
			path: i.path,
			value: i.value === undefined ? '' : show(i.value),
			why: s.reason[i.reason] + (i.detail ? `: ${i.detail}` : '')
		}))
	]);

	function label(call: ToolCall): string {
		if ('command' in call) return `Bash(${call.command})`;
		if ('path' in call) return `${call.tool}(${call.path})`;
		return call.tool;
	}

	function reason(call: ToolCall, out: Outcome): string {
		const path = 'path' in call ? call.path : '';
		const text = t(lang, `perm.reason.${out.reason}` as MessageKey, {
			rule: out.rule?.text ?? '',
			path
		});
		return out.rule ? `${text} ${s.ruleFrom.replace('{file}', name(out.rule.source))}` : text;
	}

	const rowsOf = (text: string) => Math.max(2, text.split('\n').length);
</script>

<div class="lesson">
	<div class="head">
		<h3 id="{uid}-stack">{s.stack}</h3>
		<button type="button" class="small" onclick={() => (texts = { ...blank })} disabled={!changed}>
			{s.reset}
		</button>
	</div>
	<ol class="stack" aria-labelledby="{uid}-stack">
		{#each levels as l, i (l)}
			<li>
				<label for="{uid}-{l}">
					<span class="rank">{i + 1}</span>
					<strong>{s.level[l]}</strong>
					<code>{levelFile[l]}</code>
					{#if !texts[l].trim()}<span class="empty">· {s.empty}</span>{/if}
				</label>
				<textarea
					id="{uid}-{l}"
					bind:value={texts[l]}
					rows={rowsOf(texts[l])}
					spellcheck="false"
					placeholder={s.empty}></textarea>
			</li>
		{/each}
	</ol>

	<label class="trust">
		<input type="checkbox" bind:checked={trusted} />
		{s.trusted}
	</label>

	<h3>{s.effective}</h3>
	{#if effective.length}
		<ul class="values">
			{#each effective as e, i (i)}
				<li>
					<code>{e.path}: {e.value}</code>
					<span class="lvl">{s.level[e.source]}</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="note">{s.none}</p>
	{/if}

	<h3>{s.lost}</h3>
	{#if lost.length}
		<ul class="values lost">
			{#each lost as e, i (i)}
				<li>
					<code><s>{e.path}{e.value ? `: ${e.value}` : ''}</s></code>
					<span class="lvl">{s.level[e.source]}</span>
					<span class="why">{e.why}</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="note">{s.nothingLost}</p>
	{/if}

	<h3>{s.calls}</h3>
	<p class="note">
		{s.mode.replace('{mode}', mode)}
		({modeFrom ? s.modeFrom.replace('{file}', name(modeFrom)) : s.modeDefault}).
	</p>
	<ul class="calls">
		{#each outcomes as { call, out }, i (i)}
			<li class={out.decision}>
				<div class="row">
					<code class="call">{label(call)}</code>
					<span class="chip">{t(lang, `perm.${out.decision}`)}</span>
				</div>
				<p class="why">{reason(call, out)}</p>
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
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.head h3 {
		margin-top: 0;
	}
	.small {
		font: inherit;
		font-size: 0.85rem;
		padding: 0.2rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		color: var(--ink);
		cursor: pointer;
	}
	.small:disabled {
		cursor: default;
		color: var(--muted);
	}
	.stack {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.stack label {
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		flex-wrap: wrap;
		font-size: 0.92rem;
		margin-bottom: 0.25rem;
	}
	.rank {
		display: inline-grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 999px;
		background: var(--surface-2);
		font-size: 0.8rem;
		font-weight: 700;
	}
	.empty {
		color: var(--muted);
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.88rem;
		line-height: 1.45;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
		color: var(--ink);
		resize: vertical;
	}
	.trust {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 1rem;
		font-size: 0.95rem;
	}
	.note {
		font-size: 0.92rem !important;
		color: var(--ink-2);
		margin: 0 0 0.5rem !important;
	}
	.values {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.3rem;
		font-size: 0.9rem;
	}
	.values li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.3rem 0.6rem;
		padding: 0.25rem 0;
		border-bottom: 1px solid var(--border);
	}
	.values code {
		word-break: break-all;
	}
	.lvl {
		font-size: 0.78rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
		white-space: nowrap;
	}
	.lost .lvl {
		border-color: var(--muted);
		background: var(--surface-2);
	}
	.lost .why {
		flex-basis: 100%;
		color: var(--ink-2);
		font-size: 0.88rem;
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
	.calls .why {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
		color: var(--ink-2);
	}
</style>
