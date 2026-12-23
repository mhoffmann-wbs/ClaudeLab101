<!--
	What one Read deny rule reaches: Claude's file tools, the files cat & co. name, and what it misses.
	Every outcome comes from sim/permissions (decide, default mode).
-->
<script lang="ts">
	import { currentLang, t, type MessageKey } from '#lib/i18n/index.ts';
	import { decide } from '#lib/sim/permissions/decide.ts';
	import { rulesOf } from '#lib/sim/permissions/rules.ts';
	import type { Env, ToolCall } from '#lib/sim/permissions/types.ts';
	import { reach, settings } from './examples.ts';

	const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
	const rules = rulesOf(JSON.parse(settings).permissions, 'project');
	const lang = $derived(currentLang());
	const L = {
		en: { file: '.claude/settings.json', calls: 'Calls that go after a .env file' },
		de: { file: '.claude/settings.json', calls: 'Aufrufe, die an eine .env-Datei wollen' }
	};
	const s = $derived(L[lang]);

	const rows = reach.map((r) => ({ call: r.call, out: decide(r.call, rules, 'default', env) }));

	function label(call: ToolCall): string {
		if ('command' in call) return `Bash(${call.command})`;
		if ('path' in call) return `${call.tool}(${call.path})`;
		return call.tool;
	}
</script>

<div class="lesson">
	<p class="file">{s.file}</p>
	<pre><code>{settings}</code></pre>
	<h3>{s.calls}</h3>
	<ul class="calls">
		{#each rows as { call, out }, i (i)}
			<li class={out.decision}>
				<div class="row">
					<code>{label(call)}</code>
					<span class="chip">{t(lang, `perm.${out.decision}`)}</span>
				</div>
				<p>
					{t(lang, `perm.reason.${out.reason}` as MessageKey, {
						rule: out.rule?.text ?? '',
						path: 'path' in call ? call.path : ''
					})}
				</p>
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
	.row code {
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
	p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
		color: var(--ink-2);
	}
</style>
