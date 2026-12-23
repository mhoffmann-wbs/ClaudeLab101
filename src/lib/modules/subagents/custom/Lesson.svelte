<!--
	The starter's fare-reviewer subagent, editable, with an optional user-level file of the same name,
	the main session's mode and foreground/background: which file Claude Code uses (or why it skips
	one), and the model, mode and tools the subagent really gets. Every outcome comes from play.ts
	(sim/agents); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { AgentMode, ModeFrom } from '#lib/sim/agents/mode.ts';
	import type { ModelFrom } from '#lib/sim/agents/model.ts';
	import type { RemovedBy } from '#lib/sim/agents/tools.ts';
	import type { SkipReason } from '#lib/sim/agents/define.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import { mainModes, PROJECT_PATH, projectFile, USER_PATH, userFile } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			file: `${PROJECT_PATH} (edit it)`,
			reset: 'Reset',
			user: `${USER_PATH} exists too (model: haiku, tools: Read, Grep)`,
			main: 'Your session’s mode',
			bg: 'Claude starts it in the background (the default)',
			uses: 'Claude Code uses',
			hides: 'and ignores',
			none: 'No fare-reviewer subagent is loaded.',
			skipped: 'Skipped',
			skip: {
				noFrontmatter: 'no frontmatter on the first line: read as documentation',
				noName: 'no name: read as documentation',
				badName: 'the name starts with -, contains : or is too long',
				noDescription: 'no description',
				yamlError: 'the frontmatter isn’t valid YAML'
			} as Record<SkipReason, string>,
			unknown: 'Unknown fields, ignored without an error',
			model: 'Model',
			modelFrom: {
				parameter: 'Claude passed it',
				definition: 'the file’s model field',
				env: 'CLAUDE_CODE_SUBAGENT_MODEL',
				parent: 'your session’s model'
			} as Record<ModelFrom, string>,
			mode: 'Permission mode',
			modeFrom: {
				inherited: 'no permissionMode: your session’s mode',
				mainWins: 'your session is in this mode, so the file’s permissionMode is ignored',
				planStays: 'your session is in plan mode, so the subagent stays in plan mode',
				own: 'the file’s permissionMode',
				bypassRefused: 'bypassPermissions only applies when your session runs in it',
				autoUnavailable: 'auto mode isn’t available here',
				invalid: 'not a permission mode: your session’s mode'
			} as Record<ModeFrom, string>,
			tools: 'Tools it gets',
			removed: 'Tools it doesn’t get',
			by: {
				everySubagent: 'no subagent gets it',
				background: 'not available in the background',
				builtin: 'the built-in agent excludes it',
				disallowed: 'disallowedTools',
				notListed: 'not in tools'
			} as Record<RemovedBy, string>,
			unresolved: 'Entries in tools that match nothing',
			zero: 'Nothing in tools resolves to a tool: the subagent won’t launch.'
		},
		de: {
			file: `${PROJECT_PATH} (bearbeitbar)`,
			reset: 'Zurücksetzen',
			user: `${USER_PATH} gibt es auch (model: haiku, tools: Read, Grep)`,
			main: 'Modus deiner Sitzung',
			bg: 'Claude startet ihn im Hintergrund (Standard)',
			uses: 'Claude Code nimmt',
			hides: 'und ignoriert',
			none: 'Kein Subagent fare-reviewer ist geladen.',
			skipped: 'Übersprungen',
			skip: {
				noFrontmatter: 'kein Frontmatter in der ersten Zeile: gilt als Dokumentation',
				noName: 'kein name: gilt als Dokumentation',
				badName: 'der name beginnt mit -, enthält : oder ist zu lang',
				noDescription: 'keine description',
				yamlError: 'das Frontmatter ist kein gültiges YAML'
			} as Record<SkipReason, string>,
			unknown: 'Unbekannte Felder, ohne Fehler ignoriert',
			model: 'Modell',
			modelFrom: {
				parameter: 'von Claude übergeben',
				definition: 'das Feld model der Datei',
				env: 'CLAUDE_CODE_SUBAGENT_MODEL',
				parent: 'das Modell deiner Sitzung'
			} as Record<ModelFrom, string>,
			mode: 'Berechtigungsmodus',
			modeFrom: {
				inherited: 'kein permissionMode: der Modus deiner Sitzung',
				mainWins:
					'deine Sitzung ist in diesem Modus, also wird das permissionMode der Datei ignoriert',
				planStays: 'deine Sitzung ist im Plan-Modus, also bleibt der Subagent im Plan-Modus',
				own: 'das permissionMode der Datei',
				bypassRefused: 'bypassPermissions gilt nur, wenn deine Sitzung darin läuft',
				autoUnavailable: 'der Auto-Modus ist hier nicht verfügbar',
				invalid: 'kein Berechtigungsmodus: der Modus deiner Sitzung'
			} as Record<ModeFrom, string>,
			tools: 'Tools, die er bekommt',
			removed: 'Tools, die er nicht bekommt',
			by: {
				everySubagent: 'bekommt kein Subagent',
				background: 'im Hintergrund nicht verfügbar',
				builtin: 'der eingebaute Agent schließt es aus',
				disallowed: 'disallowedTools',
				notListed: 'nicht in tools'
			} as Record<RemovedBy, string>,
			unresolved: 'Einträge in tools, die auf nichts passen',
			zero: 'Nichts in tools ergibt ein Tool: Der Subagent startet nicht.'
		}
	};
	const s = $derived(L[lang]);

	let text = $state(projectFile);
	let withUser = $state(false);
	let main = $state<AgentMode>('default');
	let background = $state(true);

	const p = $derived(play({ project: text, withUser, main, background }));
	const removedBy = $derived(
		p.pool
			? (Object.keys(s.by) as RemovedBy[])
					.map((by) => ({
						by,
						tools: p.pool!.removed.filter((r) => r.by === by).map((r) => r.tool)
					}))
					.filter((g) => g.tools.length)
			: []
	);
</script>

<div class="lesson">
	<div class="editor">
		<label for="agent-md">{s.file}</label>
		<textarea id="agent-md" bind:value={text} spellcheck="false" rows="14"></textarea>
		<div class="row">
			<Button onclick={() => (text = projectFile)} disabled={text === projectFile}>
				{s.reset}
			</Button>
		</div>
		<label class="check">
			<input type="checkbox" bind:checked={withUser} /> <code>{s.user}</code>
		</label>
		{#if withUser}<pre class="user">{userFile}</pre>{/if}
	</div>

	<div class="result">
		<SegmentedControl
			label={s.main}
			options={mainModes.map((m) => ({ value: m, label: m }))}
			bind:value={main}
		/>
		<label class="check"><input type="checkbox" bind:checked={background} /> {s.bg}</label>

		{#each p.registry.skipped as sk (sk.origin)}
			<p class="warn" role="status">
				<b>{s.skipped}:</b> <code>{sk.origin}</code>, {s.skip[sk.reason]}
			</p>
		{/each}

		{#if p.def}
			<p class="uses">
				{s.uses} <code>{p.def.origin}</code>
				{#each p.registry.shadowed.filter((x) => x.def.source !== 'builtin') as sh (sh.def.origin)}
					<span>{s.hides} <code>{sh.def.origin}</code></span>
				{/each}
			</p>
			{#if p.def.unknown.length}
				<p class="warn">{s.unknown}: <code>{p.def.unknown.join(', ')}</code></p>
			{/if}
			<dl>
				<dt>{s.model}</dt>
				<dd><code>{p.model!.model}</code> · {s.modelFrom[p.model!.from]}</dd>
				<dt>{s.mode}</dt>
				<dd><code>{p.mode!.mode}</code> · {s.modeFrom[p.mode!.from]}</dd>
				<dt>{s.tools}</dt>
				<dd>
					{#if p.pool!.zeroTools}
						<span class="err">{s.zero}</span>
					{:else}
						{#each p.pool!.tools as tool (tool)}<code class="tool">{tool}</code>{/each}
					{/if}
				</dd>
				{#if p.pool!.unresolved.length}
					<dt>{s.unresolved}</dt>
					<dd><code>{p.pool!.unresolved.join(', ')}</code></dd>
				{/if}
				<dt>{s.removed}</dt>
				<dd>
					<ul class="removed">
						{#each removedBy as g (g.by)}
							<li><span>{s.by[g.by]}:</span> <code>{g.tools.join(', ')}</code></li>
						{/each}
					</ul>
				</dd>
			</dl>
		{:else}
			<p class="warn">{s.none}</p>
		{/if}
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
		margin: 0.6rem 0;
	}
	.check code {
		font-size: 0.78rem;
		overflow-wrap: anywhere;
	}
	.user {
		font-size: 0.75rem;
		padding: 0.5rem;
		background: var(--surface-2);
		border-radius: 6px;
		white-space: pre-wrap;
		margin: 0;
	}
	.result {
		display: grid;
		gap: 0.3rem;
		justify-items: start;
	}
	.result > p {
		margin: 0.3rem 0 0 !important;
	}
	.uses {
		font-weight: 600;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.warn,
	.err {
		color: var(--critical);
	}
	dl {
		margin: 0.4rem 0 0;
		width: 100%;
	}
	dt {
		font-weight: 600;
		font-size: 0.9rem;
		margin-top: 0.6rem;
	}
	dd {
		margin: 0.2rem 0 0;
		font-size: 0.92rem;
	}
	.tool {
		display: inline-block;
		margin: 0 0.3rem 0.3rem 0;
	}
	.removed {
		margin: 0;
		padding-left: 1.1rem;
		color: var(--ink-2);
	}
</style>
