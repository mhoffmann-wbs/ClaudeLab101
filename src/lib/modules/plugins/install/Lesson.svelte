<!--
	The team's .claude/settings.json and your user and local files, all editable, trust, whether you
	ran the install command, and a --plugin-dir copy: what the first session does with the marketplace
	the repo declares, and per plugin whether it loads, which file decided that, and the names its
	skills and agents get. Every outcome comes from play.ts (sim/plugins); this component only renders
	it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { MarketplaceStatus, Plugin, PluginStatus } from '#lib/sim/plugins/plugins.ts';
	import { componentNames, levelFile } from '#lib/sim/plugins/plugins.ts';
	import Button from '#lib/ui/Button.svelte';
	import {
		installCommand,
		localSettings,
		MARKETPLACE,
		pluginDirFlag,
		projectSettings,
		userSettings
	} from './examples.ts';
	import { initial, play } from './play.ts';

	const lang = $derived(currentLang());
	const SEP = ' · ';
	const L = {
		en: {
			project: '.claude/settings.json (the team’s, checked in)',
			user: '~/.claude/settings.json (yours)',
			local: '.claude/settings.local.json (yours, this repo)',
			reset: 'Reset',
			trusted: 'You trusted this folder (the trust dialog)',
			install: 'After a first session, you ran',
			pluginDir: 'You start with',
			market: 'Marketplace',
			mStatus: {
				known: 'on your machine',
				registers: 'your first session registers it in the background',
				ignored: 'ignored without a message until you trust the folder'
			} as Record<MarketplaceStatus, string>,
			installed: (id: string) => `Installed plugin: ${id} (scope: project)`,
			writes: 'and writes',
			noMarket: `${MARKETPLACE} isn’t on your machine, so the install finds no such plugin. Trust the folder, or add the marketplace yourself first.`,
			blocked: 'Managed settings block this plugin.',
			status: {
				loads: '✔ loads',
				off: '○ off',
				blocked: '✘ blocked',
				notInstalled: '⏸ not installed here',
				replaced: '○ replaced',
				ignored: '✘ not loaded'
			} as Record<PluginStatus, string>,
			by: 'enabledPlugins in',
			byDefault: {
				marketplace: 'no file that counts mentions it: a marketplace plugin stays off',
				inline: '--plugin-dir: on for this session'
			},
			overrides: 'overrides',
			stillLoads: (src: string) =>
				`Disabled in ~/.claude/settings.json but still loads — ${src} settings enable it, which overrides your user setting`,
			untrusted: 'Doesn’t count until you trust the folder:',
			notInstalled: 'The project turns it on, but it isn’t on this machine. Install it with',
			replaced: (id: string) =>
				`${id} takes its place. claude plugin list still shows this one as enabled.`,
			ignored: (id: string) => `Managed settings lock ${id}, so this copy is ignored.`,
			skills: 'Skills',
			agents: 'Agents'
		},
		de: {
			project: '.claude/settings.json (vom Team, eingecheckt)',
			user: '~/.claude/settings.json (deine)',
			local: '.claude/settings.local.json (deine, dieses Repo)',
			reset: 'Zurücksetzen',
			trusted: 'Du hast diesem Ordner vertraut (Vertrauensdialog)',
			install: 'Nach einer ersten Sitzung hast du ausgeführt:',
			pluginDir: 'Du startest mit',
			market: 'Marketplace',
			mStatus: {
				known: 'auf deinem Rechner',
				registers: 'deine erste Sitzung registriert ihn im Hintergrund',
				ignored: 'ohne Meldung ignoriert, bis du dem Ordner vertraust'
			} as Record<MarketplaceStatus, string>,
			installed: (id: string) => `Installed plugin: ${id} (scope: project)`,
			writes: 'und schreibt',
			noMarket: `${MARKETPLACE} ist nicht auf deinem Rechner, also findet die Installation das Plugin nicht. Vertrau dem Ordner oder füg den Marketplace vorher selbst hinzu.`,
			blocked: 'Verwaltete Einstellungen sperren dieses Plugin.',
			status: {
				loads: '✔ lädt',
				off: '○ aus',
				blocked: '✘ gesperrt',
				notInstalled: '⏸ hier nicht installiert',
				replaced: '○ ersetzt',
				ignored: '✘ nicht geladen'
			} as Record<PluginStatus, string>,
			by: 'enabledPlugins in',
			byDefault: {
				marketplace: 'keine Datei, die zählt, nennt es: ein Marketplace-Plugin bleibt aus',
				inline: '--plugin-dir: an für diese Sitzung'
			},
			overrides: 'überstimmt',
			stillLoads: (src: string) =>
				`Disabled in ~/.claude/settings.json but still loads — ${src} settings enable it, which overrides your user setting`,
			untrusted: 'Zählt erst, wenn du dem Ordner vertraust:',
			notInstalled:
				'Das Projekt schaltet es ein, aber auf diesem Rechner ist es nicht. Installier es mit',
			replaced: (id: string) =>
				`${id} nimmt seinen Platz ein. claude plugin list zeigt dieses trotzdem als aktiviert.`,
			ignored: (id: string) =>
				`Verwaltete Einstellungen sperren ${id}, deshalb wird diese Kopie ignoriert.`,
			skills: 'Skills',
			agents: 'Agenten'
		}
	};
	const s = $derived(L[lang]);

	let project = $state(initial.project);
	let user = $state(initial.user);
	let local = $state(initial.local);
	let trusted = $state(initial.trusted);
	let install = $state(initial.install);
	let pluginDir = $state(initial.pluginDir);

	const r = $derived(play({ project, user, local, trusted, install, pluginDir }));

	/** The source names the docs' "still loads" message uses. */
	const docsSource = {
		project: 'project',
		local: 'project, gitignored',
		cli: 'cli flag',
		managed: 'managed',
		user: 'user'
	};
	function stillLoads(p: Plugin) {
		return (
			p.enabled &&
			p.enabledFrom !== 'default' &&
			p.overridden.some((o) => o.source === 'user' && !o.value)
		);
	}
	const sourceOf = (m: { source?: unknown }) => {
		const src = m.source as { repo?: string; url?: string; path?: string } | undefined;
		return src?.repo ?? src?.url ?? src?.path ?? '';
	};
</script>

<div class="lesson">
	<div class="editor">
		{#each [{ id: 'pl-project', label: s.project, rows: 11, get: () => project, set: (v: string) => (project = v), init: projectSettings }, { id: 'pl-user', label: s.user, rows: 3, get: () => user, set: (v: string) => (user = v), init: userSettings }, { id: 'pl-local', label: s.local, rows: 3, get: () => local, set: (v: string) => (local = v), init: localSettings }] as f (f.id)}
			<label for={f.id}>{f.label}</label>
			<textarea
				id={f.id}
				value={f.get()}
				oninput={(e) => f.set(e.currentTarget.value)}
				spellcheck="false"
				rows={f.rows}></textarea>
			<div class="row">
				<Button onclick={() => f.set(f.init)} disabled={f.get() === f.init}>{s.reset}</Button>
			</div>
		{/each}
	</div>

	<div class="result">
		<label class="check"><input type="checkbox" bind:checked={trusted} /> {s.trusted}</label>
		<label class="check">
			<input type="checkbox" bind:checked={install} />
			<span>{s.install} <code>{installCommand}</code></span>
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={pluginDir} />
			<span>{s.pluginDir} <code>claude {pluginDirFlag}</code></span>
		</label>

		{#each r.marketplaces as m (m.name)}
			<article class="card {m.status === 'ignored' ? 'bad' : 'good'}">
				<h3><span>{s.market} <code>{m.name}</code></span></h3>
				<p class="meta">
					{s.mStatus[m.status]}{#if m.from}{SEP}<code>{levelFile[m.from]}</code>{/if}
				</p>
				{#if sourceOf(m)}<p class="meta"><code>{sourceOf(m)}</code></p>{/if}
			</article>
		{/each}

		{#if r.install}
			{#if r.install.ok}
				<p class="out">
					<code>{s.installed(r.install.key)}</code>
					{s.writes} <code>"{r.install.key}": {r.install.value}</code> →
					<code>{r.install.file}</code>
				</p>
			{:else}
				<p class="warn">{r.install.reason === 'blocked' ? s.blocked : s.noMarket}</p>
			{/if}
		{/if}

		{#each r.plugins as p (p.id)}
			<article class="card {p.status}">
				<h3>
					<code>{p.id}</code>
					<span class="status">{s.status[p.status]}</span>
				</h3>
				<p class="meta">
					{#if p.enabledFrom === 'default'}
						{s.byDefault[p.origin]}
					{:else}
						{s.by} <code>{levelFile[p.enabledFrom]}</code>: <code>{p.enabled}</code>
					{/if}
				</p>
				{#each p.overridden as o (o.source)}
					<p class="meta">
						{s.overrides} <code>{levelFile[o.source]}</code>: <code>{o.value}</code>
					</p>
				{/each}
				{#if stillLoads(p) && p.enabledFrom !== 'default'}
					<p class="note"><code>{s.stillLoads(docsSource[p.enabledFrom])}</code></p>
				{/if}
				{#each p.untrusted as u (u.source)}
					<p class="warn">
						{s.untrusted} <code>{levelFile[u.source]}</code>: <code>{u.value}</code>
					</p>
				{/each}
				{#if p.status === 'notInstalled'}
					<p class="note">{s.notInstalled} <code>{installCommand}</code></p>
				{/if}
				{#if p.status === 'replaced' && p.conflict}
					<p class="note">{s.replaced(p.conflict)}</p>
				{/if}
				{#if p.status === 'ignored' && p.conflict}
					<p class="warn">{s.ignored(p.conflict)}</p>
				{/if}
				{#if p.status === 'loads' && p.manifest}
					{@const names = componentNames(p.manifest)}
					{#if names.skills.length}
						<p class="label">{s.skills}</p>
						<p>
							{#each names.skills as n (n)}<code class="name">{n}</code>{/each}
						</p>
					{/if}
					{#if names.agents.length}
						<p class="label">{s.agents}</p>
						<p>
							{#each names.agents as n (n)}<code class="name">{n}</code>{/each}
						</p>
					{/if}
				{/if}
			</article>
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
		margin: 0.2rem 0;
		font-size: 0.92rem;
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
	}
	.out,
	.note {
		font-size: 0.88rem;
	}
	.card {
		--c: var(--border);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.6rem 0.8rem;
	}
	.card.good,
	.card.loads {
		--c: var(--good);
	}
	.card.notInstalled {
		--c: var(--series-2);
	}
	.card.bad,
	.card.blocked,
	.card.ignored {
		--c: var(--critical);
	}
	.card h3 {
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
	.card p {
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
	.name {
		display: inline-block;
		margin: 0 0.3rem 0.3rem 0;
	}
</style>
