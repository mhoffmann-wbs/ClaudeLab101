<!--
	The team's .mcp.json and the project's .claude/settings.json, both editable, your own local-scope
	tickets entry, trust, interactive or claude -p, and whether TICKETS_TOKEN is set: per server, the
	scope it loads from, whether Claude Code connects it, asks first or rejects it, and what the server
	gets once the ${VAR} references are expanded. Every outcome comes from play.ts (sim/mcp); this
	component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { Approval, ServerDef, Status, Warning } from '#lib/sim/mcp/servers.ts';
	import { mcpToolName } from '#lib/sim/mcp/servers.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { localServers, mcpJson, projectSettings, serverTools, TOKEN } from './examples.ts';
	import { initial, play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			mcp: '.mcp.json (the team’s, checked in)',
			settings: '.claude/settings.json (checked in)',
			reset: 'Reset',
			local: 'Your local-scope tickets entry in ~/.claude.json',
			trusted: 'You trusted this folder (the trust dialog)',
			token: `TICKETS_TOKEN is set (${TOKEN})`,
			session: 'Session',
			status: {
				connects: '✔ connects',
				asks: '⏸ asks you at startup',
				rejected: '✘ rejected'
			} as Record<Status, string>,
			approval: {
				notProject: 'local and user servers need no approval',
				rejectedBy: 'disabledMcpjsonServers in',
				enabledBy: 'enabledMcpjsonServers in',
				allBy: 'enableAllProjectMcpServers in',
				headless: 'claude -p can’t ask, so it loads without asking',
				nobody: 'no settings file approves it'
			} as Record<Approval, string>,
			scope: 'scope',
			hides: 'hides the entry in',
			gets: 'The server gets',
			tools: 'Claude sees',
			warn: {
				missingVar: (v: string) => `\${${v}} isn’t set and has no default: used as written`,
				credentialEmpty: (v: string) => `${v} reads as empty toward a remote server`,
				conflict: (v: string) => `the same name with another endpoint in ${v} scope`
			},
			ignored: 'Ignored until you trust the folder',
			skipped: 'Skipped',
			none: 'No servers.'
		},
		de: {
			mcp: '.mcp.json (vom Team, eingecheckt)',
			settings: '.claude/settings.json (eingecheckt)',
			reset: 'Zurücksetzen',
			local: 'Dein tickets-Eintrag im Local-Scope in ~/.claude.json',
			trusted: 'Du hast diesem Ordner vertraut (Vertrauensdialog)',
			token: `TICKETS_TOKEN ist gesetzt (${TOKEN})`,
			session: 'Sitzung',
			status: {
				connects: '✔ verbindet',
				asks: '⏸ fragt dich beim Start',
				rejected: '✘ abgelehnt'
			} as Record<Status, string>,
			approval: {
				notProject: 'Local- und User-Server brauchen keine Freigabe',
				rejectedBy: 'disabledMcpjsonServers in',
				enabledBy: 'enabledMcpjsonServers in',
				allBy: 'enableAllProjectMcpServers in',
				headless: 'claude -p kann nicht fragen und lädt ihn ohne Frage',
				nobody: 'keine Einstellungsdatei gibt ihn frei'
			} as Record<Approval, string>,
			scope: 'Scope',
			hides: 'verdeckt den Eintrag im',
			gets: 'Der Server bekommt',
			tools: 'Claude sieht',
			warn: {
				missingVar: (v: string) =>
					`\${${v}} ist nicht gesetzt und hat keinen Default: bleibt wörtlich`,
				credentialEmpty: (v: string) => `${v} ist gegenüber einem Remote-Server leer`,
				conflict: (v: string) => `derselbe Name mit anderem Endpunkt im ${v}-Scope`
			},
			ignored: 'Ignoriert, bis du dem Ordner vertraust',
			skipped: 'Übersprungen',
			none: 'Keine Server.'
		}
	};
	const s = $derived(L[lang]);

	let mcp = $state(initial.mcp);
	let settings = $state(initial.settings);
	let withLocal = $state(initial.withLocal);
	let trusted = $state(initial.trusted);
	let token = $state(initial.token);
	let session = $state<'claude' | 'claude -p'>('claude');

	const r = $derived(
		play({ mcp, settings, withLocal, trusted, token, headless: session === 'claude -p' })
	);

	function warnText(w: Warning) {
		return s.warn[w.kind](w.detail);
	}
	function gets(d: ServerDef): string {
		if (d.transport === 'stdio') return [d.command, ...(d.args ?? [])].join(' ');
		const headers = Object.entries(d.headers ?? {}).map(([k, v]) => `${k}: ${v}`);
		return [d.url, ...headers].join('\n');
	}
</script>

<div class="lesson">
	<div class="editor">
		<label for="mcp-json">{s.mcp}</label>
		<textarea id="mcp-json" bind:value={mcp} spellcheck="false" rows="16"></textarea>
		<div class="row">
			<Button onclick={() => (mcp = mcpJson)} disabled={mcp === mcpJson}>{s.reset}</Button>
		</div>
		<label for="mcp-settings">{s.settings}</label>
		<textarea id="mcp-settings" bind:value={settings} spellcheck="false" rows="5"></textarea>
		<div class="row">
			<Button onclick={() => (settings = projectSettings)} disabled={settings === projectSettings}>
				{s.reset}
			</Button>
		</div>
		<label class="check"><input type="checkbox" bind:checked={withLocal} /> {s.local}</label>
		{#if withLocal}<pre class="user">{localServers}</pre>{/if}
	</div>

	<div class="result">
		<SegmentedControl
			label={s.session}
			options={[
				{ value: 'claude', label: 'claude' },
				{ value: 'claude -p', label: 'claude -p' }
			]}
			bind:value={session}
		/>
		<label class="check">
			<input type="checkbox" bind:checked={trusted} disabled={session === 'claude -p'} />
			{s.trusted}
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={token} /> <code>{s.token}</code>
		</label>

		{#each r.ignored as ig (ig.source + ig.key)}
			<p class="warn">{s.ignored}: <code>{ig.key}</code></p>
		{/each}
		{#each r.skipped as sk, i (i)}
			<p class="warn">{s.skipped}: <code>{sk.name || sk.scope}</code> ({sk.reason})</p>
		{/each}

		{#each r.servers as srv (srv.def.name)}
			<article class="server {srv.status}">
				<h3>
					<code>{srv.def.name}</code>
					<span class="status">{s.status[srv.status]}</span>
				</h3>
				<p class="meta">
					{srv.def.scope}
					{s.scope} · {s.approval[srv.approval]}
					{#if srv.approvalFrom}<code>{srv.approvalFrom}</code>{/if}
				</p>
				{#each srv.shadows as sh (sh.scope)}
					<p class="meta">{s.hides} <code>{sh.scope}</code> {s.scope}</p>
				{/each}
				{#if srv.status !== 'rejected'}
					<p class="label">{s.gets}</p>
					<pre>{gets(srv.expanded)}</pre>
				{/if}
				{#each srv.warnings as w (w.kind + w.detail)}
					<p class="warn">⚠ {warnText(w)}</p>
				{/each}
				{#if srv.status === 'connects' && serverTools[srv.def.name]}
					<p class="label">{s.tools}</p>
					<p>
						{#each serverTools[srv.def.name] as tool (tool)}
							<code class="tool">{mcpToolName(srv.def.name, tool)}</code>
						{/each}
					</p>
				{/if}
			</article>
		{:else}
			<p>{s.none}</p>
		{/each}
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
	label[for] {
		display: block;
		font-weight: 600;
		font-size: 0.95rem;
		margin: 0 0 0.4rem;
	}
	textarea {
		hyphens: manual;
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
		margin: 0.4rem 0 0.8rem;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		margin: 0.4rem 0;
		font-size: 0.92rem;
	}
	.check code {
		font-size: 0.78rem;
		overflow-wrap: anywhere;
	}
	pre {
		hyphens: manual;
		font-size: 0.75rem;
		padding: 0.5rem;
		background: var(--surface-2);
		border-radius: 6px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		margin: 0.2rem 0 0;
	}
	.result {
		display: grid;
		gap: 0.5rem;
	}
	.result > p {
		margin: 0 !important;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.warn {
		color: var(--critical);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
	.server {
		--c: var(--good);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.6rem 0.8rem;
	}
	.server.asks {
		--c: var(--series-2);
	}
	.server.rejected {
		--c: var(--critical);
	}
	.server h3 {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		flex-wrap: wrap;
		margin: 0;
		font-size: 1rem;
	}
	.status {
		font-weight: 600;
		font-size: 0.9rem;
	}
	.server p {
		margin: 0.2rem 0 0;
		font-size: 0.88rem;
	}
	.meta {
		color: var(--ink-2);
	}
	.label {
		font-weight: 600;
		margin-top: 0.5rem !important;
	}
	.tool {
		display: inline-block;
		margin: 0 0.3rem 0.3rem 0;
	}
</style>
