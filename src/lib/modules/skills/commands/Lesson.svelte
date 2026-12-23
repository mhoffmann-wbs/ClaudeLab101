<!--
	A prompt box: what the / menu lists and highlights for the letters you type, and what Enter does
	with the line (runs a command now or after the turn, Unknown command, or a prompt to Claude).
	Every outcome comes from sim/commands; this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { menu, submit } from '#lib/sim/commands/menu.ts';
	import { purpose, samples } from './examples.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			box: 'Your prompt',
			samples: 'Try',
			responding: 'Claude is responding (in the middle of a turn)',
			menu: 'The / menu',
			top: 'highlighted',
			skill: 'Skill',
			alias: 'alias',
			typo: 'A typo: nothing is highlighted, the close matches stay listed.',
			noMatch: (q: string) => `No commands match "/${q}"`,
			noMenu: 'The menu only filters while you type the name; the rest of the line is arguments.',
			enter: 'Enter',
			runs: 'Runs',
			viaAlias: (a: string) => `you typed its alias /${a}`,
			viaTop: 'the highlighted suggestion',
			args: 'with the arguments',
			builtin: 'A built-in command: Claude Code runs it itself.',
			skillRun:
				'A bundled skill: Claude Code hands Claude a prompt, and Claude does the work with its tools.',
			queued: 'Claude is responding, so it waits until the current turn ends.',
			now: 'It runs at once, without waiting for the turn to end.',
			unknown: (t: string) => `Unknown command: /${t}. Nothing runs.`,
			prompt: 'Not a command: the line goes to Claude as a prompt.',
			mentions: (n: string) => `The /${n} in it is just text: a command counts only at the start.`,
			empty: 'Type / and some letters.'
		},
		de: {
			box: 'Dein Prompt',
			samples: 'Probier',
			responding: 'Claude antwortet gerade (mitten in einem Zug)',
			menu: 'Das /-Menü',
			top: 'hervorgehoben',
			skill: 'Skill',
			alias: 'Alias',
			typo: 'Ein Tippfehler: Nichts ist hervorgehoben, die ähnlichen Treffer bleiben in der Liste.',
			noMatch: (q: string) => `No commands match "/${q}"`,
			noMenu:
				'Das Menü filtert nur, solange du den Namen tippst; der Rest der Zeile sind Argumente.',
			enter: 'Enter',
			runs: 'Führt aus:',
			viaAlias: (a: string) => `du hast seinen Alias /${a} getippt`,
			viaTop: 'der hervorgehobene Vorschlag',
			args: 'mit den Argumenten',
			builtin: 'Ein eingebauter Befehl: Claude Code führt ihn selbst aus.',
			skillRun:
				'Ein mitgelieferter Skill: Claude Code gibt Claude einen Prompt, und Claude erledigt die Arbeit mit seinen Tools.',
			queued: 'Claude antwortet gerade, also wartet er, bis der aktuelle Zug endet.',
			now: 'Er läuft sofort, ohne auf das Ende des Zugs zu warten.',
			unknown: (t: string) => `Unknown command: /${t}. Nichts wird ausgeführt.`,
			prompt: 'Kein Befehl: Die Zeile geht als Prompt an Claude.',
			mentions: (n: string) => `Das /${n} darin ist nur Text: Ein Befehl zählt nur am Anfang.`,
			empty: 'Tippe / und ein paar Buchstaben.'
		}
	};
	const s = $derived(L[lang]);

	let line = $state('/new');
	let responding = $state(false);

	const typingName = $derived(line.startsWith('/') && !/\s/.test(line));
	const m = $derived(typingName ? menu(line.slice(1)) : undefined);
	const out = $derived(line.trim() ? submit(line, responding) : undefined);
</script>

<div class="lesson">
	<div class="input">
		<label for="cmd-line">{s.box}</label>
		<input id="cmd-line" bind:value={line} spellcheck="false" autocomplete="off" />
		<div class="samples" role="group" aria-label={s.samples}>
			<span>{s.samples}:</span>
			{#each samples as x (x)}
				<button type="button" class:on={line === x} onclick={() => (line = x)}>{x}</button>
			{/each}
		</div>
		<label class="check">
			<input type="checkbox" bind:checked={responding} />
			{s.responding}
		</label>

		<h3>{s.menu}</h3>
		{#if m}
			{#if m.typo}<p class="note">{s.typo}</p>{/if}
			{#if m.items.length}
				<ul class="menu">
					{#each m.items as it (it.command.name)}
						<li class:top={it === m.highlighted}>
							<code class="name">/{it.command.name}</code>
							{#if it.via !== it.command.name}<span class="muted">{s.alias} /{it.via}</span>{/if}
							{#if it.command.args}<code class="args">{it.command.args}</code>{/if}
							{#if it.command.kind === 'skill'}<span class="badge">{s.skill}</span>{/if}
							{#if it === m.highlighted}<span class="badge top-badge">{s.top}</span>{/if}
							<span class="purpose">{purpose[it.command.name]?.[lang]}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="nomatch"><code>{s.noMatch(m.query)}</code></p>
			{/if}
		{:else}
			<p class="note">{line.startsWith('/') ? s.noMenu : s.empty}</p>
		{/if}
	</div>

	<div class="result" aria-live="polite">
		<h3>{s.enter} →</h3>
		{#if out?.type === 'run'}
			<p class="run">
				{s.runs} <code>/{out.command.name}</code>
				{#if out.via === 'alias'}({s.viaAlias(line.slice(1).split(/\s/)[0].toLowerCase())}){/if}
				{#if out.via === 'highlight'}({s.viaTop}){/if}
				{#if out.args}{s.args} <code>{out.args}</code>{/if}
			</p>
			<p>{out.command.kind === 'skill' ? s.skillRun : s.builtin}</p>
			{#if responding}
				<p class:wait={out.when === 'queued'}>{out.when === 'queued' ? s.queued : s.now}</p>
			{/if}
		{:else if out?.type === 'unknown'}
			<p class="err">{s.unknown(out.token)}</p>
		{:else if out?.type === 'prompt'}
			<p>{s.prompt}</p>
			{#if out.mentions}<p class="note">{s.mentions(out.mentions.name)}</p>{/if}
		{/if}
	</div>
</div>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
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
	#cmd-line {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.95rem;
		padding: 0.5rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-2);
		color: var(--ink);
	}
	.samples {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		align-items: center;
		margin: 0.6rem 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.samples button {
		font-family: var(--mono);
		font-size: 0.78rem;
		padding: 0.15rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
	}
	.samples button.on,
	.samples button:hover {
		border-color: var(--accent);
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		margin: 0.4rem 0;
	}
	h3 {
		font-size: 0.95rem;
		margin: 1rem 0 0.4rem;
	}
	.result h3 {
		margin-top: 0;
	}
	.menu {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 8px;
		overflow: hidden;
	}
	.menu li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.5rem;
		align-items: baseline;
		padding: 0.35rem 0.6rem;
		border-top: 1px solid var(--border);
		font-size: 0.85rem;
	}
	.menu li:first-child {
		border-top: none;
	}
	.menu li.top {
		background: var(--surface-2);
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.name {
		font-weight: 700;
	}
	.args,
	.muted {
		color: var(--ink-2);
		font-size: 0.78rem;
	}
	.purpose {
		flex-basis: 100%;
		color: var(--ink-2);
	}
	.badge {
		font-size: 0.72rem;
		font-weight: 600;
		padding: 0 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--border);
	}
	.top-badge {
		border-color: var(--accent);
	}
	code {
		overflow-wrap: anywhere;
	}
	.note {
		color: var(--ink-2);
		font-size: 0.88rem;
	}
	.nomatch code {
		font-size: 0.85rem;
	}
	.result {
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.8rem 1rem;
		background: var(--surface);
	}
	.result p {
		margin: 0.3rem 0 0 !important;
		font-size: 0.92rem;
	}
	.run {
		font-weight: 600;
		border-left: 3px solid var(--good);
		padding-left: 0.5rem;
	}
	.wait {
		color: var(--series-2-ink);
	}
	.err {
		color: var(--critical);
		font-weight: 600;
	}
</style>
