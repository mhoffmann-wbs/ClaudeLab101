<!--
	Two panels. `prompt`: the couchette prompt's three parts (what, where, check) switched on and off,
	the prompt they make and the session it plays (play.ts → sim/session, worded by the Explorer's
	captions). `mention`: one `@` at a target in sleeper, with CLAUDE_CODE_DISABLE_FILE_MENTIONS set
	where you choose, and what Claude Code puts into the message (sim/mentions). This component only
	renders what the simulators return.
-->
<script lang="ts">
	import { caption, mentionText } from '#lib/explorer/captions.ts';
	import { shortPath } from '#lib/lab/files.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		outputs,
		promptText,
		says,
		targets,
		varAts,
		wheres,
		type Target,
		type VarAt,
		type Where
	} from './examples.ts';
	import { mention, play, setup } from './play.ts';

	let { panel }: { panel: 'prompt' | 'mention' } = $props();

	const lang = $derived(currentLang());
	const L = {
		en: {
			parts: 'The parts of your prompt',
			what: 'What: the rate, “at 14 cents per km”',
			where: 'Where',
			wheres: { none: 'not said', path: 'src/fares.ts', mention: '@src/fares.ts' } as Record<
				Where,
				string
			>,
			check: 'Check: “then run the tests”',
			prompt: 'Your prompt',
			session: 'One way the session goes',
			requests: (n: number) => `${n} requests to the model.`,
			changed: 'Files changed',
			none: 'none',
			tests: {
				asked: 'Claude stops before it changes anything: it needs an answer from you.',
				unchecked:
					'npm test now fails (couchettes have no fare yet), and Claude never ran it to see.',
				checked: 'Claude ran npm test: red, then green.'
			},
			request: (n: number) => `request ${n}`,
			context: (n: string) => `context ${n} tokens`,
			target: 'Your @ points at',
			varAt: 'CLAUDE_CODE_DISABLE_FILE_MENTIONS=1 is set in',
			varAts: {
				nowhere: 'nowhere',
				shell: 'your shell',
				user: 'user settings',
				project: 'project settings'
			} as Record<VarAt, string>,
			brings: 'What Claude Code puts into your message',
			listing: 'The listing',
			hooks: 'No tool call, so no PreToolUse hook runs.'
		},
		de: {
			parts: 'Die Teile deines Prompts',
			what: 'Was: der Preis, „mit 14 Cent pro km“',
			where: 'Wo',
			wheres: { none: 'nicht gesagt', path: 'src/fares.ts', mention: '@src/fares.ts' } as Record<
				Where,
				string
			>,
			check: 'Prüfung: „und führ dann die Tests aus“',
			prompt: 'Dein Prompt',
			session: 'So kann die Sitzung laufen',
			requests: (n: number) => `${n} Anfragen ans Modell.`,
			changed: 'Geänderte Dateien',
			none: 'keine',
			tests: {
				asked: 'Claude hört auf, bevor es etwas ändert: Es braucht eine Antwort von dir.',
				unchecked:
					'npm test schlägt jetzt fehl (couchettes have no fare yet), und Claude hat es nie ausgeführt.',
				checked: 'Claude hat npm test ausgeführt: rot, dann grün.'
			},
			request: (n: number) => `Anfrage ${n}`,
			context: (n: string) => `Kontext ${n} Tokens`,
			target: 'Dein @ zeigt auf',
			varAt: 'CLAUDE_CODE_DISABLE_FILE_MENTIONS=1 steht in',
			varAts: {
				nowhere: 'nirgends',
				shell: 'deiner Shell',
				user: 'den Benutzereinstellungen',
				project: 'den Projekteinstellungen'
			} as Record<VarAt, string>,
			brings: 'Was Claude Code in deine Nachricht legt',
			listing: 'Die Liste',
			hooks: 'Kein Tool-Aufruf, also läuft kein PreToolUse-Hook.'
		}
	};
	const s = $derived(L[lang]);
	const num = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

	// The prompt panel.
	let what = $state(true);
	let where = $state<Where>('path');
	let check = $state(true);
	const parts = $derived({ what, where, check });
	const played = $derived(play(parts));
	const words = $derived({
		prompts: { prompt: { en: promptText(parts, 'en'), de: promptText(parts, 'de') } },
		says
	});
	const rows = $derived.by(() => {
		let n = 0;
		return played.trace.events
			.filter((e) => e.kind !== 'start')
			.map((e) => ({
				e,
				c: caption(e, played.trace, setup, lang, words),
				request: e.kind === 'tool' || e.kind === 'say' ? ++n : undefined,
				output: e.kind === 'tool' && e.status === 'ran' ? outputs[e.id] : undefined
			}));
	});
	const verdict = $derived(!what ? 'asked' : check ? 'checked' : 'unchecked');

	// The mention panel.
	let target = $state<Target>('src/fares.ts');
	let varAt = $state<VarAt>('nowhere');
	const mentioned = $derived(mention(target, varAt));
</script>

<div class="lesson">
	{#if panel === 'prompt'}
		<fieldset>
			<legend>{s.parts}</legend>
			<label><input type="checkbox" bind:checked={what} /> {s.what}</label>
			<div class="field">
				<span class="lbl">{s.where}</span>
				<SegmentedControl
					label={s.where}
					bind:value={where}
					options={wheres.map((v) => ({ value: v, label: s.wheres[v] }))}
				/>
			</div>
			<label><input type="checkbox" bind:checked={check} /> {s.check}</label>
		</fieldset>

		<h3>{s.prompt}</h3>
		<p class="prompt"><code>{promptText(parts, lang)}</code></p>

		<h3>{s.session}</h3>
		<!-- prettier-ignore -->
		<p class="sum">
			{s.requests(played.requests)}
			{s.changed}: {#if played.changed.length}{#each played.changed as f (f)}<span class="f"><code>{f}</code></span>{/each}{:else}{s.none}{/if}.
			<b class={verdict}>{s.tests[verdict]}</b>
		</p>
		<ol class="transcript" aria-live="polite">
			{#each rows as { e, c, request, output }, i (i)}
				<li class="{e.kind} {c.tone ?? ''}">
					<p class="title">
						{#if e.kind === 'tool'}<code>{c.title}</code>{:else}<b>{c.title}</b>{/if}
					</p>
					<p class="text">{c.text}</p>
					{#if output}<pre>{output.text}</pre>{/if}
					{#if request}
						<p class="meta">{s.request(request)} · {s.context(num(e.context.total))}</p>
					{/if}
				</li>
			{/each}
		</ol>
	{:else}
		<div class="controls">
			<div class="field">
				<span class="lbl">{s.target}</span>
				<SegmentedControl
					label={s.target}
					bind:value={target}
					options={targets.map((v) => ({ value: v, label: '@' + v }))}
				/>
			</div>
			<div class="field">
				<span class="lbl">{s.varAt}</span>
				<SegmentedControl
					label={s.varAt}
					bind:value={varAt}
					options={varAts.map((v) => ({ value: v, label: s.varAts[v] }))}
				/>
			</div>
		</div>

		<h3>{s.brings}</h3>
		<div class="result {mentioned.mention.kind}" aria-live="polite">
			<p>{mentionText(mentioned.mention, setup, lang)}</p>
			{#if mentioned.memory.length}
				<!-- prettier-ignore -->
				<p>
					+ {#each mentioned.memory as m (m.path)}<span class="f"><code>{shortPath(setup, m.path)}</code></span>{/each}
				</p>
			{/if}
			{#if mentioned.mention.listing}
				<p class="lbl">{s.listing}</p>
				<pre>{mentioned.mention.listing.join('\n')}</pre>
			{/if}
			<p class="meta">{s.hooks}</p>
		</div>
	{/if}
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
	}
	fieldset {
		display: grid;
		gap: 0.6rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.6rem 0.9rem 0.8rem;
		margin: 0;
	}
	legend {
		font-size: 0.9rem;
		color: var(--ink-2);
		padding: 0 0.3rem;
	}
	.controls {
		display: grid;
		gap: 0.75rem;
	}
	.field {
		display: grid;
		gap: 0.25rem;
		justify-items: start;
	}
	.lbl {
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	h3 {
		font-size: 1rem;
		margin: 1.1rem 0 0.4rem;
	}
	.lesson .prompt {
		margin: 0;
		padding: 0.5rem 0.7rem;
		border-left: 4px solid var(--ink);
		background: var(--surface-2);
		border-radius: 0 8px 8px 0;
	}
	.lesson .sum {
		font-size: 0.9rem;
		color: var(--ink-2);
		margin: 0 0 0.8rem;
	}
	.sum b {
		display: block;
		margin-top: 0.3rem;
		font-weight: 600;
		padding-left: 0.5rem;
		border-left: 4px solid var(--border);
		color: var(--ink);
	}
	.sum b.checked {
		border-left-color: var(--good);
	}
	.sum b.asked {
		border-left-color: var(--series-2);
	}
	.sum b.unchecked {
		border-left-color: var(--critical);
	}
	.transcript {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.4rem;
	}
	.transcript li {
		padding: 0.4rem 0.7rem;
		border: 1px solid var(--border);
		border-left: 4px solid var(--border);
		border-radius: 0 8px 8px 0;
		background: var(--surface);
	}
	.transcript li.prompt {
		border-left-color: var(--ink);
	}
	.transcript li.good {
		border-left-color: var(--good);
	}
	.transcript li.stop {
		background: var(--surface-2);
	}
	.lesson .title,
	.lesson .text,
	.lesson .meta,
	.result p {
		margin: 0;
	}
	.lesson .text {
		font-size: 0.92rem;
		color: var(--ink-2);
	}
	.lesson .meta {
		font-size: 0.8rem;
		color: var(--ink-2);
		margin-top: 0.2rem;
	}
	.result {
		display: grid;
		gap: 0.35rem;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border);
		border-left: 4px solid var(--good);
		border-radius: 0 8px 8px 0;
		background: var(--surface);
	}
	.result.pathOnly,
	.result.missing {
		border-left-color: var(--series-2);
	}
	code {
		font-size: 0.85rem;
	}
	.f + .f::before {
		content: ', ';
	}
	pre {
		margin: 0.4rem 0 0;
		padding: 0.4rem 0.6rem;
		font-size: 0.78rem;
		background: var(--surface-2);
		border-radius: 6px;
		white-space: pre-wrap;
	}
</style>
