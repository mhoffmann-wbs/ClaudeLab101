<!--
	The repo's .gitignore (editable) and whether Claude Code or you created .claude/settings.local.json:
	your global excludes file after Claude Code's first write, and per file whether git add -A takes
	it, the line that keeps it out, and what it does in a teammate's clone. Every outcome comes from
	play.ts (sim/team); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { CloneEffect, SharedFile } from '#lib/sim/team/share.ts';
	import Button from '#lib/ui/Button.svelte';
	import { excludesFile, gitignore as initialGitignore } from './examples.ts';
	import { initial, play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			gitignore: '.gitignore (the repo’s)',
			reset: 'Reset',
			wrote:
				'Claude Code wrote .claude/settings.local.json (you answered “Yes, and don’t ask again”)',
			handMade: 'Untick: you created it by hand',
			excludes: 'your global git excludes',
			empty: '(empty)',
			commit: 'In your commit: your teammates get these',
			out: 'Out of git: they stay on your machine',
			home: 'In your home directory: never in the repo',
			by: (file: string, line: number, pattern: string) => `${file}, line ${line}: ${pattern}`,
			under: (dir: string) => `matches the folder ${dir}/, so nothing below it can come back`,
			problem: {
				personalCommitted: 'Personal, but it goes into the commit.',
				teamIgnored: 'Your teammates need this, but git leaves it out.'
			},
			effect: {
				instructions: 'Loads as project instructions.',
				yourInstructions: 'Loads for every teammate as their own private instructions.',
				teamSettings:
					'Its permissions, hooks and plugins apply; its allow rules once they trust the folder.',
				yourSettings:
					'Becomes their local file: it ranks above the team’s, and as a tracked file its allow rules wait until they trust the folder.',
				asksFirst: 'Each server asks for approval in their first interactive session.',
				command: 'They can run it as',
				agent: 'They can delegate to the subagent',
				loads: 'There for them too.'
			} as Record<CloneEffect, string>,
			what: {
				'CLAUDE.md': 'the team’s instructions',
				'CLAUDE.local.md': `your notes: "Use booking GRP-4711 for manual tests."`,
				'.claude/settings.json': 'the team’s permissions and hooks',
				'.claude/settings.local.json': 'your saved approvals',
				'.claude/rules/fares.md': 'the team’s rule for fares',
				'.claude/skills/quote/SKILL.md': 'the team’s skill',
				'.claude/agents/fare-reviewer.md': 'the team’s subagent',
				'.mcp.json': 'the timetable server',
				'~/.claude/CLAUDE.md': 'your instructions for every project',
				'~/.claude/settings.json': 'your settings for every project',
				'~/.claude/skills/standup/SKILL.md': 'your /standup skill',
				'~/.claude.json': 'your tickets server (local scope), trust decisions',
				'~/.claude/projects/sleeper/memory/MEMORY.md': 'what your Claude saved in auto memory'
			} as Record<string, string>
		},
		de: {
			gitignore: '.gitignore (die des Repos)',
			reset: 'Zurücksetzen',
			wrote:
				'Claude Code hat .claude/settings.local.json geschrieben (du hast „Yes, and don’t ask again“ gewählt)',
			handMade: 'Abwählen: du hast sie von Hand angelegt',
			excludes: 'deine globalen Git-Excludes',
			empty: '(leer)',
			commit: 'In deinem Commit: dein Team bekommt sie',
			out: 'Nicht in Git: sie bleiben auf deinem Rechner',
			home: 'In deinem Home-Verzeichnis: nie im Repo',
			by: (file: string, line: number, pattern: string) => `${file}, Zeile ${line}: ${pattern}`,
			under: (dir: string) => `trifft den Ordner ${dir}/, also kann nichts darunter wieder hinein`,
			problem: {
				personalCommitted: 'Persönlich, kommt aber in den Commit.',
				teamIgnored: 'Dein Team braucht sie, aber Git lässt sie weg.'
			},
			effect: {
				instructions: 'Lädt als Projektanweisungen.',
				yourInstructions: 'Lädt bei allen im Team als ihre eigenen privaten Anweisungen.',
				teamSettings:
					'Ihre Berechtigungen, Hooks und Plugins gelten; ihre allow-Regeln, sobald sie dem Ordner vertrauen.',
				yourSettings:
					'Wird ihre lokale Datei: Sie steht über der des Teams, und als getrackte Datei warten ihre allow-Regeln, bis sie dem Ordner vertrauen.',
				asksFirst: 'Jeder Server fragt in ihrer ersten interaktiven Sitzung nach Freigabe.',
				command: 'Sie können ihn ausführen als',
				agent: 'Sie können an den Subagenten delegieren:',
				loads: 'Auch bei ihnen da.'
			} as Record<CloneEffect, string>,
			what: {
				'CLAUDE.md': 'die Anweisungen des Teams',
				'CLAUDE.local.md': `deine Notizen: "Use booking GRP-4711 for manual tests."`,
				'.claude/settings.json': 'Berechtigungen und Hooks des Teams',
				'.claude/settings.local.json': 'deine gespeicherten Freigaben',
				'.claude/rules/fares.md': 'die Regel des Teams für Tarife',
				'.claude/skills/quote/SKILL.md': 'der Skill des Teams',
				'.claude/agents/fare-reviewer.md': 'der Subagent des Teams',
				'.mcp.json': 'der Fahrplan-Server',
				'~/.claude/CLAUDE.md': 'deine Anweisungen für jedes Projekt',
				'~/.claude/settings.json': 'deine Einstellungen für jedes Projekt',
				'~/.claude/skills/standup/SKILL.md': 'dein Skill /standup',
				'~/.claude.json': 'dein tickets-Server (local scope), Vertrauensentscheidungen',
				'~/.claude/projects/sleeper/memory/MEMORY.md':
					'was dein Claude im Auto-Memory gespeichert hat'
			} as Record<string, string>
		}
	};
	const s = $derived(L[lang]);

	let gitignore = $state(initial.gitignore);
	let wrote = $state(initial.wrote);

	const r = $derived(play({ gitignore, wrote }));
	const groups = $derived([
		{ id: 'commit', title: s.commit, items: r.files.filter((f) => f.committed) },
		{
			id: 'out',
			title: s.out,
			items: r.files.filter((f) => f.place === 'repo' && !f.committed)
		},
		{ id: 'home', title: s.home, items: r.files.filter((f) => f.place === 'home') }
	]);
	const fileName = (f: SharedFile) =>
		f.ignored?.file === 'excludes' ? excludesFile : '.gitignore';
	const tone = (f: SharedFile) => (f.problem ? 'bad' : f.committed ? 'good' : 'mine');
</script>

<div class="lesson">
	<div class="editor">
		<label for="ts-gitignore">{s.gitignore}</label>
		<textarea id="ts-gitignore" bind:value={gitignore} spellcheck="false" rows="7"></textarea>
		<div class="row">
			<Button
				onclick={() => (gitignore = initialGitignore)}
				disabled={gitignore === initialGitignore}
			>
				{s.reset}
			</Button>
		</div>
		<label class="check">
			<input type="checkbox" bind:checked={wrote} />
			<span>{s.wrote}<br /><span class="meta">{s.handMade}</span></span>
		</label>
		<p class="label"><code>{excludesFile}</code> ({s.excludes})</p>
		<pre class="excludes">{r.excludes || s.empty}</pre>
	</div>

	<div class="result">
		{#each groups as g (g.id)}
			{#if g.items.length}
				<h3 class="group">{g.title}</h3>
				{#each g.items as f (f.path)}
					<article class="card {tone(f)}">
						<h4><code>{f.path}</code></h4>
						{#if s.what[f.path]}<p class="meta">{s.what[f.path]}</p>{/if}
						{#if f.problem}<p class="warn">{s.problem[f.problem]}</p>{/if}
						{#if f.ignored}
							<p class="meta">
								<code>{s.by(fileName(f), f.ignored.line, f.ignored.pattern)}</code>
								{#if f.ignored.dir}<br />{s.under(f.ignored.dir)}{/if}
							</p>
						{/if}
						{#if f.effect}
							<p>
								{s.effect[f.effect]}
								{#if f.name}<code>{f.name}</code>{/if}
							</p>
						{/if}
					</article>
				{/each}
			{/if}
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
	textarea,
	.excludes {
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
	}
	textarea {
		resize: vertical;
	}
	.excludes {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.row {
		margin: 0.4rem 0 0.8rem;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		margin: 0.2rem 0 0.8rem;
		font-size: 0.92rem;
	}
	.result {
		display: grid;
		gap: 0.5rem;
	}
	.group {
		margin: 0.6rem 0 0;
		font-size: 1rem;
	}
	.group:first-child {
		margin-top: 0;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.lesson .label {
		font-weight: 600;
		font-size: 0.92rem;
		margin: 0 0 0.4rem;
	}
	.lesson .meta {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
	.card {
		--c: var(--border);
		border: 1px solid var(--border);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.5rem 0.8rem;
	}
	.card.good {
		--c: var(--good);
	}
	.card.bad {
		--c: var(--critical);
	}
	.card h4 {
		margin: 0;
		font-size: 0.95rem;
	}
	.lesson .card p {
		margin: 0.2rem 0 0;
		font-size: 0.88rem;
	}
	.card .warn {
		color: var(--critical);
		font-weight: 600;
	}
</style>
