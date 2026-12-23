<!--
	Rewind a three-prompt session: pick a checkpoint from the rewind menu and a restore action, and see
	which prompts remain, what lands in the input, and for every file what a code restore does: put it
	back, leave it (only Bash or you changed it), or throw away your own change. Outcomes come from
	sim/session/checkpoints.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import {
		rewind,
		type Actor,
		type FileOutcome,
		type RewindAction
	} from '#lib/sim/session/checkpoints.ts';
	import { commands, conversation, versions } from './examples.ts';

	const lang = $derived(currentLang());
	const uid = $props.id();

	const L = {
		en: {
			session: 'The session',
			by: { edit: 'Claude · Edit', bash: 'Bash', subagent: 'subagent', you: 'you, in your editor' },
			menu: 'Rewind menu (/rewind, or Esc twice)',
			action: 'Action',
			actions: {
				codeAndConversation: 'Restore code and conversation',
				conversation: 'Restore conversation',
				code: 'Restore code'
			},
			conv: 'The conversation afterwards',
			noPrompts: 'No prompts left: the conversation starts over.',
			input: 'In the input, ready to edit or send again:',
			files: 'The files afterwards',
			now: 'now',
			after: 'after',
			missing: 'no file',
			keep: 'Restore conversation leaves every file as it is now.',
			restored: 'Restored.',
			undoes:
				'This undoes the Bash change too: Claude had edited the file with its own tools first.',
			loses: 'Your own change in it is lost.',
			unchanged: 'Already as it was at that point.',
			bashOnly: 'Stays: only a Bash command changed it.',
			youOnly: 'Stays: you changed it, and Claude’s file tools never touched it.',
			mixed: 'Stays: Claude’s file tools never touched it.'
		},
		de: {
			session: 'Die Sitzung',
			by: {
				edit: 'Claude · Edit',
				bash: 'Bash',
				subagent: 'Subagent',
				you: 'du, im Editor'
			},
			menu: 'Rewind-Menü (/rewind oder zweimal Esc)',
			action: 'Aktion',
			actions: {
				codeAndConversation: 'Restore code and conversation',
				conversation: 'Restore conversation',
				code: 'Restore code'
			},
			conv: 'Das Gespräch danach',
			noPrompts: 'Keine Prompts mehr: Das Gespräch beginnt von vorn.',
			input: 'In der Eingabezeile, zum Ändern oder erneuten Senden:',
			files: 'Die Dateien danach',
			now: 'jetzt',
			after: 'danach',
			missing: 'keine Datei',
			keep: 'Restore conversation lässt jede Datei, wie sie jetzt ist.',
			restored: 'Wiederhergestellt.',
			undoes:
				'Das nimmt auch die Bash-Änderung zurück: Claude hatte die Datei vorher mit seinen eigenen Tools bearbeitet.',
			loses: 'Deine eigene Änderung darin geht verloren.',
			unchanged: 'Schon so wie zu diesem Zeitpunkt.',
			bashOnly: 'Bleibt: Nur ein Bash-Befehl hat sie geändert.',
			youOnly: 'Bleibt: Du hast sie geändert, Claudes Datei-Tools haben sie nie angefasst.',
			mixed: 'Bleibt: Claudes Datei-Tools haben sie nie angefasst.'
		}
	};
	const s = $derived(L[lang]);

	let checkpoint = $state(0);
	let action = $state<RewindAction>('codeAndConversation');

	const result = $derived(rewind(conversation, checkpoint, action));
	const actions: RewindAction[] = ['codeAndConversation', 'conversation', 'code'];

	const label = (v: string | null) => (v === null ? s.missing : versions[v][lang]);

	function actor(turn: number, path: string, by: Actor): string {
		return by === 'bash' ? `Bash(${commands[`${turn}:${path}`]})` : s.by[by];
	}

	function verdict(o: FileOutcome): { cls: string; text: string } {
		if (o.verdict === 'restored')
			return {
				cls: o.losesYours ? 'deny' : 'allow',
				text: [s.restored, o.undoesOthers ? s.undoes : '', o.losesYours ? s.loses : '']
					.filter(Boolean)
					.join(' ')
			};
		if (o.verdict === 'unchanged') return { cls: 'muted', text: s.unchanged };
		const text = o.changedBy.every((b) => b === 'bash')
			? s.bashOnly
			: o.changedBy.every((b) => b === 'you')
				? s.youOnly
				: s.mixed;
		return { cls: 'ask', text };
	}
</script>

<div class="lesson">
	<h3>{s.session}</h3>
	<ol class="turns">
		{#each conversation.turns as turn, i (i)}
			<li>
				<p class="prompt"><span aria-hidden="true">&gt;</span> {turn.prompt}</p>
				<ul class="changes">
					{#each turn.changes as c, j (j)}
						<li>
							<code>{c.path}</code>
							<span class="who">{actor(i, c.path, c.by)}</span>
							<span class="ver">→ {label(c.content)}</span>
						</li>
					{/each}
				</ul>
			</li>
		{/each}
	</ol>

	<div class="pickers">
		<fieldset>
			<legend>{s.menu}</legend>
			{#each conversation.turns as turn, i (i)}
				<label class="opt">
					<input type="radio" name="{uid}-cp" value={i} bind:group={checkpoint} />
					<code>{turn.prompt}</code>
				</label>
			{/each}
		</fieldset>
		<fieldset>
			<legend>{s.action}</legend>
			{#each actions as a (a)}
				<label class="opt">
					<input type="radio" name="{uid}-act" value={a} bind:group={action} />
					<span>{s.actions[a]}</span>
				</label>
			{/each}
		</fieldset>
	</div>

	<h3>{s.conv}</h3>
	{#if result.prompts.length}
		<ol class="kept">
			{#each result.prompts as p, i (i)}
				<li><code>&gt; {p}</code></li>
			{/each}
		</ol>
	{:else}
		<p class="note">{s.noPrompts}</p>
	{/if}
	{#if result.input}
		<p class="note">{s.input}</p>
		<p class="input"><code>&gt; {result.input}</code></p>
	{/if}

	<h3>{s.files}</h3>
	{#if action === 'conversation'}
		<p class="note">{s.keep}</p>
	{:else}
		<ul class="files" aria-live="polite">
			{#each result.outcomes as o (o.path)}
				{@const v = verdict(o)}
				<li class={v.cls}>
					<div class="row">
						<code>{o.path}</code>
						<span class="vers">
							{s.now}: {label(o.now)} · {s.after}: {label(
								o.verdict === 'untracked' ? o.now : o.after
							)}
						</span>
					</div>
					<p>{v.text}</p>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.lesson {
		margin: 1.5rem 0;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	h3:first-child {
		margin-top: 0;
	}
	.turns,
	.changes,
	.files,
	.kept {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.turns {
		display: grid;
		gap: 0.6rem;
	}
	.prompt,
	.input {
		font-family: var(--mono);
		font-size: 0.9rem !important;
		margin: 0 !important;
		padding: 0.4rem 0.7rem;
		border-left: 4px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
	}
	.changes {
		margin: 0.3rem 0 0 1rem;
		display: grid;
		gap: 0.2rem;
		font-size: 0.88rem;
	}
	.changes li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.6rem;
		align-items: baseline;
	}
	.who {
		font-family: var(--mono);
		font-size: 0.8rem;
		color: var(--ink-2);
		word-break: break-all;
	}
	.ver,
	.vers {
		color: var(--ink-2);
	}
	.pickers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
	fieldset {
		margin: 0;
		padding: 0.5rem 0.75rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--page);
	}
	legend {
		font-weight: 700;
		font-size: 0.92rem;
		padding: 0 0.3rem;
	}
	.opt {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		padding: 0.15rem 0;
		cursor: pointer;
		font-size: 0.9rem;
	}
	.opt code {
		word-break: break-word;
	}
	.kept {
		display: grid;
		gap: 0.25rem;
	}
	.note {
		font-size: 0.92rem !important;
		color: var(--ink-2);
		margin: 0.4rem 0 0.3rem !important;
	}
	.files {
		display: grid;
		gap: 0.5rem;
	}
	.files > li {
		--c: var(--muted);
		border-left: 4px solid var(--c);
		background: color-mix(in srgb, var(--c) 8%, var(--surface));
		border-radius: 0 6px 6px 0;
		padding: 0.45rem 0.75rem;
	}
	.allow {
		--c: var(--good) !important;
	}
	.ask {
		--c: var(--series-2) !important;
	}
	.deny {
		--c: var(--critical) !important;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.25rem 0.75rem;
		flex-wrap: wrap;
		font-size: 0.9rem;
	}
	.files p {
		margin: 0.25rem 0 0 !important;
		font-size: 0.92rem !important;
		color: var(--ink-2);
	}
</style>
