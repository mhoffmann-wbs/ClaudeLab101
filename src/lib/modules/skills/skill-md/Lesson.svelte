<!--
	The starter's quote skill, editable, against four messages and a compaction: the line Claude sees
	before you type, who invokes the skill, the text Claude receives (or why it never does) and what
	comes back after a compaction. Every outcome comes from play.ts (sim/skills); this component only
	renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { Invoker, Refusal } from '#lib/sim/skills/invoke.ts';
	import Button from '#lib/ui/Button.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import {
		LATER_SKILL_TOKENS,
		MAX_LATER,
		messages,
		ROUTES_COMMAND,
		SKILL_PATH,
		skillFile,
		type MessageId
	} from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const num = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
	const L = {
		en: {
			file: `${SKILL_PATH} (edit it)`,
			reset: 'Reset',
			before: 'Before you type, Claude sees',
			hiddenWhy: {
				disableModelInvocation:
					'Nothing: disable-model-invocation keeps the skill out of the listing.',
				override: 'Nothing: skillOverrides hides it.'
			},
			truncated: 'description and when_to_use are cut at 1,536 characters',
			tokens: (n: number) => `about ${num(n)} tokens, in every request`,
			menu: 'In the / menu',
			notInMenu: 'not listed (user-invocable: false)',
			noFrontmatter: 'No frontmatter on the first line: the whole file is the skill’s content.',
			yamlError: 'The frontmatter isn’t valid YAML: the skill loads with no fields set.',
			unknown: 'Unknown fields, ignored without an error',
			message: 'Your message',
			invoker: {
				you: 'You invoke it: Claude Code runs the skill now.',
				claude: 'Claude can load it if it judges that your message matches the description.',
				claudeWithPermission:
					'Nothing runs directly: /quote counts as your permission, and Claude may run the skill for this message.'
			} as Record<Invoker, string>,
			claudeArgs: (a: string) => `Claude picks the arguments, for example ${a}.`,
			refused: {
				notUserInvocable: 'user-invocable: false: typing /quote doesn’t run it.',
				overrideOff: 'skillOverrides turns it off.',
				notForClaude:
					'Claude can’t: disable-model-invocation, and your message doesn’t name /quote.'
			} as Record<Refusal, string>,
			receives: 'Claude receives',
			bodyTokens: (n: number) => `about ${num(n)} tokens, from now on in every request`,
			appended: 'No placeholder took the arguments, so Claude Code appended them.',
			standIn: `Only ${ROUTES_COMMAND} runs here; other commands show a stand-in output.`,
			abort: {
				permissionDenied: 'A deny rule matches the command: the invocation aborts.',
				notAllowed:
					'The command would need your approval, and injected commands never ask: the invocation aborts. Claude never sees the skill.',
				commandFailed: 'The command failed: the invocation aborts.'
			},
			after: 'After a compaction',
			later: `Skills you invoke after /quote (${num(LATER_SKILL_TOKENS)} tokens each)`,
			status: {
				full: 'comes back in full',
				truncated: 'first 5,000 tokens',
				dropped: 'dropped: the 25,000 tokens are used up'
			},
			nothing: 'The skill wasn’t invoked, so there is nothing to bring back.'
		},
		de: {
			file: `${SKILL_PATH} (bearbeitbar)`,
			reset: 'Zurücksetzen',
			before: 'Bevor du tippst, sieht Claude',
			hiddenWhy: {
				disableModelInvocation:
					'Nichts: disable-model-invocation hält den Skill aus der Liste heraus.',
				override: 'Nichts: skillOverrides blendet ihn aus.'
			},
			truncated: 'description und when_to_use werden bei 1.536 Zeichen abgeschnitten',
			tokens: (n: number) => `etwa ${num(n)} Tokens, in jeder Anfrage`,
			menu: 'Im /-Menü',
			notInMenu: 'nicht aufgeführt (user-invocable: false)',
			noFrontmatter:
				'Kein Frontmatter in der ersten Zeile: Die ganze Datei ist der Inhalt des Skills.',
			yamlError: 'Das Frontmatter ist kein gültiges YAML: Der Skill lädt ohne Felder.',
			unknown: 'Unbekannte Felder, ohne Fehler ignoriert',
			message: 'Deine Nachricht',
			invoker: {
				you: 'Du rufst ihn auf: Claude Code führt den Skill sofort aus.',
				claude:
					'Claude kann ihn laden, wenn es findet, dass deine Nachricht zur description passt.',
				claudeWithPermission:
					'Direkt läuft nichts: /quote gilt als deine Erlaubnis, und Claude darf den Skill für diese Nachricht ausführen.'
			} as Record<Invoker, string>,
			claudeArgs: (a: string) => `Die Argumente wählt Claude, zum Beispiel ${a}.`,
			refused: {
				notUserInvocable: 'user-invocable: false: /quote zu tippen führt ihn nicht aus.',
				overrideOff: 'skillOverrides schaltet ihn ab.',
				notForClaude:
					'Claude kann nicht: disable-model-invocation, und deine Nachricht nennt /quote nicht.'
			} as Record<Refusal, string>,
			receives: 'Claude bekommt',
			bodyTokens: (n: number) => `etwa ${num(n)} Tokens, ab jetzt in jeder Anfrage`,
			appended: 'Kein Platzhalter hat die Argumente aufgenommen, also hängt Claude Code sie an.',
			standIn: `Hier läuft nur ${ROUTES_COMMAND}; andere Befehle zeigen eine Platzhalter-Ausgabe.`,
			abort: {
				permissionDenied: 'Eine Deny-Regel passt auf den Befehl: Der Aufruf bricht ab.',
				notAllowed:
					'Der Befehl bräuchte deine Freigabe, und eingebettete Befehle fragen nie: Der Aufruf bricht ab. Claude sieht den Skill nie.',
				commandFailed: 'Der Befehl ist fehlgeschlagen: Der Aufruf bricht ab.'
			},
			after: 'Nach einer Kompaktierung',
			later: `Skills, die du nach /quote aufrufst (je ${num(LATER_SKILL_TOKENS)} Tokens)`,
			status: {
				full: 'kommt vollständig zurück',
				truncated: 'die ersten 5.000 Tokens',
				dropped: 'fällt weg: die 25.000 Tokens sind verbraucht'
			},
			nothing: 'Der Skill wurde nicht aufgerufen, also kommt nichts zurück.'
		}
	};
	const s = $derived(L[lang]);

	let file = $state(skillFile);
	let message = $state<MessageId>('direct');
	let later = $state(0);

	const p = $derived(play({ file, message, later }));
</script>

<div class="lesson">
	<div class="editor">
		<label for="skill-md">{s.file}</label>
		<textarea id="skill-md" bind:value={file} spellcheck="false" rows="22"></textarea>
		<div class="row">
			<Button onclick={() => (file = skillFile)} disabled={file === skillFile}>{s.reset}</Button>
		</div>
		{#if p.def.frontmatter !== 'ok'}
			<p class="warn">{p.def.frontmatter === 'none' ? s.noFrontmatter : s.yamlError}</p>
		{/if}
		{#if p.def.unknown.length}
			<p class="warn">{s.unknown}: <code>{p.def.unknown.join(', ')}</code></p>
		{/if}
	</div>

	<div class="result">
		<section>
			<p class="head">{s.before}</p>
			{#if p.listing.shown === 'hidden'}
				<p>{s.hiddenWhy[p.listing.why!]}</p>
			{:else}
				<pre class="listing">{p.listing.text}</pre>
				<p class="note">
					{s.tokens(p.listingTokens)}{#if p.listing.truncated}; {s.truncated}{/if}
				</p>
			{/if}
			<p class="note">
				{s.menu}:
				{#if p.menu.listed}<code>{p.menu.label}</code>{:else}{s.notInMenu}{/if}
			</p>
		</section>

		<section>
			<fieldset>
				<legend>{s.message}</legend>
				{#each messages as m (m.id)}
					<label class="radio">
						<input type="radio" name="skill-message" value={m.id} bind:group={message} />
						<code>{m.text}</code>
					</label>
				{/each}
			</fieldset>
			<p>{s.invoker[p.who.invoker]}</p>
			{#if p.who.refused}
				<p class="warn">{s.refused[p.who.refused]}</p>
			{:else if p.who.invoker !== 'you' && p.args}
				<p class="note">{s.claudeArgs(p.args)}</p>
			{/if}
			{#if p.rendered?.ok}
				<p class="head">{s.receives}</p>
				<pre class="body">{p.rendered.text}</pre>
				<p class="note">{s.bodyTokens(p.bodyTokens)}</p>
				{#if p.rendered.appendedArguments}<p class="note">{s.appended}</p>{/if}
				{#if p.standIn}<p class="note">{s.standIn}</p>{/if}
			{:else if p.rendered}
				<p class="warn" role="status">
					<code>{p.rendered.injection.pattern}</code>: {s.abort[p.rendered.reason]}
				</p>
				{#if p.rendered.message}<pre class="body">{p.rendered.message}</pre>{/if}
			{/if}
		</section>

		<section>
			<p class="head">{s.after}</p>
			<Slider label={s.later} bind:value={later} min={0} max={MAX_LATER} />
			{#if p.after.length}
				<ol class="after">
					{#each p.after as r (r.skill)}
						<li class:dropped={r.status === 'dropped'} class:mine={r.skill === p.def.name}>
							<code>/{r.skill}</code>
							<span>{num(r.tokens)} → {num(r.kept)}</span>
							<span>{s.status[r.status]}</span>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="note">{s.nothing}</p>
			{/if}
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
	fieldset {
		border: none;
		padding: 0;
		margin: 0 0 0.3rem;
		display: grid;
		gap: 0.3rem;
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
	.note {
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.warn {
		color: var(--critical);
	}
	.after {
		margin: 0.3rem 0 0;
		padding-left: 1.4rem;
		display: grid;
		gap: 0.2rem;
		font-size: 0.88rem;
	}
	.after li span {
		margin-left: 0.5rem;
		color: var(--ink-2);
	}
	.after .mine {
		font-weight: 600;
	}
	.after .dropped span {
		color: var(--critical);
	}
</style>
