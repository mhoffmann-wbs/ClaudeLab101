<!--
	The starter's Timetable style, editable, against how you pick it (the command or the outputStyle
	setting), the model and its system prompt, and when you switch: which style is active, what Claude's
	context holds and where the style sits in it, and who follows it. Every outcome comes from play.ts
	(sim/styles); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { CodingWhy, Reader } from '#lib/sim/styles/styles.ts';
	import Button from '#lib/ui/Button.svelte';
	import { models, simpleValues, start, STYLE_PATH, styleFile, type Simple } from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const num = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
	const L = {
		en: {
			file: `${STYLE_PATH} (edit it)`,
			reset: 'Reset',
			noFrontmatter:
				'No frontmatter on the first line: the whole file is the style’s instructions.',
			yamlError:
				'The frontmatter isn’t valid YAML: the style loads under its file name, with no fields set.',
			unknown: 'Unknown fields, ignored without an error',
			pick: 'How you pick it',
			command: 'Type',
			setting: 'Set in .claude/settings.local.json',
			value: 'Style name',
			listed: '/output-style with no argument lists',
			active: 'Active style',
			unknownCommand: 'No style has that name: nothing changes.',
			unknownSetting:
				'No style has exactly that name (the field must match the case): the session stays in Default.',
			saves: 'The command saves it to',
			model: 'Model',
			simple: 'CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT',
			unset: 'unset',
			when: 'When',
			whenStart: 'Picked before the session starts',
			whenSwitch: 'Switched during the session',
			context: 'What Claude gets with every request',
			systemPrompt: 'System prompt',
			base: (k: 'full' | 'short', why: 'model' | 'env') =>
				`Claude Code’s ${k === 'full' ? 'full' : 'shorter'} system prompt (${why === 'env' ? 'set by the variable' : 'the model’s default'})`,
			coding: 'Software engineering section: scope, comments, verifying',
			codingWhy: {
				shortPrompt: 'not part of the shorter prompt',
				builtIn: 'kept: Default and the built-in styles keep it',
				kept: 'kept: keep-coding-instructions: true',
				dropped: 'left out: a custom style without keep-coding-instructions'
			} as Record<CodingWhy, string>,
			styleBuiltIn: (n: string) => `${n}’s instructions (Claude Code’s own text)`,
			styleCustom: (n: string, t: number) => `${n}’s instructions, about ${num(t)} tokens`,
			noStyle: 'No style instructions: Default adds none.',
			startup: 'CLAUDE.md, skill descriptions and the rest of the startup context',
			conversation: 'Conversation',
			earlier: 'Your earlier messages and Claude’s answers',
			asMessage: 'The style’s instructions, as a message',
			next: 'Your next message: the first one answered in the new style',
			cached:
				'The system prompt stays as the session started (here: in Default), so the cache still holds it and the earlier messages.',
			startedAs: (w: CodingWhy) =>
				`Picked at the start, the software engineering section would be ${w === 'dropped' ? 'left out' : w === 'shortPrompt' ? 'absent anyway (shorter prompt)' : 'kept'}.`,
			who: 'Who follows it',
			reader: {
				main: 'Your conversation',
				fork: 'A fork (it inherits the conversation and the system prompt)',
				subagent: 'Explore or fare-reviewer (they run their own system prompt)'
			} as Record<Reader, string>,
			yes: 'yes',
			no: 'no',
			nothingToFollow: 'nothing to follow',
			compaction: 'After a compaction the style still applies.'
		},
		de: {
			file: `${STYLE_PATH} (bearbeitbar)`,
			reset: 'Zurücksetzen',
			noFrontmatter:
				'Kein Frontmatter in der ersten Zeile: Die ganze Datei sind die Anweisungen des Stils.',
			yamlError:
				'Das Frontmatter ist kein gültiges YAML: Der Stil lädt unter seinem Dateinamen, ohne Felder.',
			unknown: 'Unbekannte Felder, ohne Fehler ignoriert',
			pick: 'Wie du ihn wählst',
			command: 'Tippe',
			setting: 'Setze in .claude/settings.local.json',
			value: 'Name des Stils',
			listed: '/output-style ohne Argument listet',
			active: 'Aktiver Stil',
			unknownCommand: 'Kein Stil heißt so: Es ändert sich nichts.',
			unknownSetting:
				'Kein Stil heißt genau so (das Feld muss die Groß- und Kleinschreibung treffen): Die Sitzung bleibt bei Default.',
			saves: 'Der Befehl speichert ihn in',
			model: 'Modell',
			simple: 'CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT',
			unset: 'nicht gesetzt',
			when: 'Wann',
			whenStart: 'Gewählt, bevor die Sitzung startet',
			whenSwitch: 'Gewechselt während der Sitzung',
			context: 'Was Claude mit jeder Anfrage bekommt',
			systemPrompt: 'System-Prompt',
			base: (k: 'full' | 'short', why: 'model' | 'env') =>
				`Der ${k === 'full' ? 'volle' : 'kürzere'} System-Prompt von Claude Code (${why === 'env' ? 'von der Variable gesetzt' : 'Standard des Modells'})`,
			coding: 'Abschnitt zur Softwareentwicklung: Umfang, Kommentare, Prüfen',
			codingWhy: {
				shortPrompt: 'gehört nicht zum kürzeren Prompt',
				builtIn: 'bleibt: Default und die eingebauten Stile behalten ihn',
				kept: 'bleibt: keep-coding-instructions: true',
				dropped: 'fällt weg: ein eigener Stil ohne keep-coding-instructions'
			} as Record<CodingWhy, string>,
			styleBuiltIn: (n: string) => `Die Anweisungen von ${n} (Text von Claude Code)`,
			styleCustom: (n: string, t: number) => `Die Anweisungen von ${n}, etwa ${num(t)} Tokens`,
			noStyle: 'Keine Stil-Anweisungen: Default fügt keine hinzu.',
			startup: 'CLAUDE.md, Skill-Beschreibungen und der übrige Startkontext',
			conversation: 'Unterhaltung',
			earlier: 'Deine bisherigen Nachrichten und Claudes Antworten',
			asMessage: 'Die Anweisungen des Stils, als Nachricht',
			next: 'Deine nächste Nachricht: die erste, die im neuen Stil beantwortet wird',
			cached:
				'Der System-Prompt bleibt, wie die Sitzung gestartet ist (hier: mit Default), also hält der Cache ihn und die bisherigen Nachrichten weiter.',
			startedAs: (w: CodingWhy) =>
				`Zu Beginn gewählt, würde der Abschnitt zur Softwareentwicklung ${w === 'dropped' ? 'wegfallen' : w === 'shortPrompt' ? 'ohnehin fehlen (kürzerer Prompt)' : 'bleiben'}.`,
			who: 'Wer ihm folgt',
			reader: {
				main: 'Deine Unterhaltung',
				fork: 'Ein Fork (er erbt die Unterhaltung und den System-Prompt)',
				subagent: 'Explore oder fare-reviewer (sie haben ihren eigenen System-Prompt)'
			} as Record<Reader, string>,
			yes: 'ja',
			no: 'nein',
			nothingToFollow: 'nichts zu befolgen',
			compaction: 'Nach einer Kompaktierung gilt der Stil weiter.'
		}
	};
	const s = $derived(L[lang]);

	let file = $state(styleFile);
	let how = $state(start.how);
	let value = $state(start.value);
	let model = $state(start.model);
	let simple = $state<Simple>(start.simple);
	let when = $state(start.when);

	const p = $derived(play({ file, how, value, model, simple, when }));
</script>

<div class="lesson">
	<div class="editor">
		<label for="style-md">{s.file}</label>
		<textarea id="style-md" bind:value={file} spellcheck="false" rows="16"></textarea>
		<div class="row">
			<Button onclick={() => (file = styleFile)} disabled={file === styleFile}>{s.reset}</Button>
		</div>
		{#if p.custom.frontmatter !== 'ok'}
			<p class="warn">{p.custom.frontmatter === 'none' ? s.noFrontmatter : s.yamlError}</p>
		{/if}
		{#if p.custom.unknown.length}
			<p class="warn">{s.unknown}: <code>{p.custom.unknown.join(', ')}</code></p>
		{/if}

		<fieldset>
			<legend>{s.pick}</legend>
			<label class="radio">
				<input type="radio" name="style-how" value="command" bind:group={how} />
				<span>{s.command} <code>/output-style {value}</code></span>
			</label>
			<label class="radio">
				<input type="radio" name="style-how" value="setting" bind:group={how} />
				<span>{s.setting}: <code>"outputStyle": "{value}"</code></span>
			</label>
			<label class="field">
				<span>{s.value}</span>
				<input type="text" bind:value spellcheck="false" />
			</label>
			<p class="note">{s.listed}: <code>{p.listed.join(', ')}</code></p>
		</fieldset>

		<div class="selects">
			<label class="field">
				<span>{s.model}</span>
				<select bind:value={model}>
					{#each models as m (m)}<option value={m}>{m}</option>{/each}
				</select>
			</label>
			<label class="field">
				<span><code>{s.simple}</code></span>
				<select bind:value={simple}>
					{#each simpleValues as v (v)}<option value={v}>{v || s.unset}</option>{/each}
				</select>
			</label>
			<label class="field">
				<span>{s.when}</span>
				<select bind:value={when}>
					<option value="start">{s.whenStart}</option>
					<option value="switch">{s.whenSwitch}</option>
				</select>
			</label>
		</div>
	</div>

	<div class="result">
		<section>
			<p class="head">{s.active}: <code>{p.style.name}</code></p>
			{#if p.picked.unknown}
				<p class="warn" role="status">{how === 'command' ? s.unknownCommand : s.unknownSetting}</p>
			{:else if p.picked.saves}
				<p class="note">
					{s.saves} <code>{p.picked.saves.file}</code>:
					<code>"outputStyle": "{p.picked.saves.outputStyle}"</code>
				</p>
			{/if}
		</section>

		<section>
			<p class="head">{s.context}</p>
			<ol class="stack">
				<li class="group">{s.systemPrompt}</li>
				<li>{s.base(p.prompt.kind, p.prompt.kindWhy)}</li>
				<li class:off={!p.prompt.coding}>{s.coding}: <em>{s.codingWhy[p.prompt.codingWhy]}</em></li>
				{#if p.where === 'systemPrompt'}
					<li class="style">
						{#if !p.adds}{s.noStyle}{:else if p.instructions !== undefined}{s.styleCustom(
								p.style.name,
								p.instructionTokens
							)}{:else}{s.styleBuiltIn(p.style.name)}{/if}
					</li>
				{/if}
				<li>{s.startup}</li>
				<li class="group">{s.conversation}</li>
				<li>{s.earlier}</li>
				{#if p.where === 'message' && p.adds}
					<li class="style">
						{s.asMessage}{#if p.instructions !== undefined}: {s.styleCustom(
								p.style.name,
								p.instructionTokens
							)}{/if}
					</li>
				{/if}
				<li>{s.next}</li>
			</ol>
			{#if p.instructions}<pre class="body">{p.instructions}</pre>{/if}
			{#if p.where === 'message' && p.adds}
				<p class="note">{s.cached}</p>
				{#if !p.style.builtIn}<p class="note">{s.startedAs(p.atStart.codingWhy)}</p>{/if}
			{/if}
		</section>

		<section>
			<p class="head">{s.who}</p>
			<ul class="who">
				{#each p.follows as f (f.reader)}
					<li>
						{s.reader[f.reader]}:
						<strong class:yes={f.yes} class:none={!p.adds}>
							{!p.adds ? s.nothingToFollow : f.yes ? s.yes : s.no}
						</strong>
					</li>
				{/each}
			</ul>
			{#if p.adds}<p class="note">{s.compaction}</p>{/if}
		</section>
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
	fieldset {
		border: none;
		padding: 0;
		margin: 0 0 0.8rem;
		display: grid;
		gap: 0.35rem;
	}
	legend {
		font-weight: 600;
		font-size: 0.95rem;
		padding: 0;
		margin-bottom: 0.3rem;
	}
	.radio {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
	}
	.field {
		display: grid;
		gap: 0.2rem;
		font-size: 0.88rem;
	}
	.selects {
		display: grid;
		gap: 0.6rem;
	}
	input[type='text'],
	select {
		font: inherit;
		font-size: 0.88rem;
		padding: 0.3rem 0.45rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		color: var(--ink);
		max-width: 100%;
	}
	.result {
		display: grid;
		gap: 1.1rem;
		min-width: 0;
	}
	section {
		display: grid;
		gap: 0.35rem;
		min-width: 0;
	}
	section > p {
		margin: 0 !important;
	}
	.head {
		font-weight: 600;
		margin: 0.2rem 0 0;
		font-size: 0.95rem;
	}
	.stack {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.2rem;
		font-size: 0.88rem;
	}
	.stack li {
		padding: 0.3rem 0.55rem;
		border-left: 3px solid var(--border);
		background: var(--surface-2);
		border-radius: 0 6px 6px 0;
	}
	.stack .group {
		background: none;
		border: none;
		padding: 0.4rem 0 0;
		font-weight: 600;
		color: var(--ink-2);
	}
	.stack .style {
		border-left-color: var(--good);
		font-weight: 600;
	}
	.stack .off {
		color: var(--ink-2);
		text-decoration: line-through;
	}
	.stack .off em {
		text-decoration: none;
		display: inline-block;
	}
	pre {
		margin: 0;
		padding: 0.5rem 0.6rem;
		font-size: 0.75rem;
		line-height: 1.45;
		background: var(--surface-2);
		border-radius: 6px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.lesson .note {
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.warn {
		color: var(--critical);
	}
	.who {
		margin: 0;
		padding-left: 1.2rem;
		display: grid;
		gap: 0.2rem;
		font-size: 0.88rem;
	}
	.who strong {
		color: var(--critical);
	}
	.who strong.none {
		color: var(--ink-2);
		font-weight: 400;
	}
	.who strong.yes {
		color: var(--good);
	}
</style>
