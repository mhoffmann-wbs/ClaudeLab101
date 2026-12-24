<!--
	A second sleeper session in a worktree: the name and worktree.baseRef give the folder, branch and
	base; .worktreeinclude decides which gitignored files come along; Claude's calls meet the
	isolation checks; and the worktree's state decides what exit does. Every outcome comes from
	play.ts (sim/worktrees); this component only renders it.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { Check, FileFate } from '#lib/sim/worktrees/worktree.ts';
	import {
		include as startInclude,
		mainState,
		ownCommand,
		repo,
		worktreeName
	} from './examples.ts';
	import { play } from './play.ts';

	const lang = $derived(currentLang());
	const L = {
		en: {
			start: '1 · Start the session',
			name: 'Name after claude -w (empty: Claude Code makes one up)',
			baseRef: 'worktree.baseRef',
			remote: 'The repository has an origin remote',
			folder: 'Folder',
			branch: 'Branch',
			base: 'Starts from',
			fromRemote: (ref: string) => `${ref}, as the remote has it`,
			fromHead: (fallback: boolean) =>
				fallback ? 'your local HEAD (no remote to branch from)' : 'your local HEAD',
			generated: 'a generated name',
			unpushed: (msg: string, yes: boolean) =>
				`Your unpushed commit “${msg}”: ${yes ? 'in the worktree' : 'not in the worktree'}`,
			uncommitted: (f: string) => `Your uncommitted change to ${f}: not in the worktree`,
			files: '2 · Your files in the worktree',
			include: '.worktreeinclude',
			fate: {
				checkedOut: () => '✔ checked out: git tracks it',
				copied: (f: FileFate & { fate: 'copied' }) =>
					`✔ copied: gitignored, and line ${f.line} (${f.pattern}) matches it`,
				missing: (f: FileFate & { fate: 'missing' }) =>
					`✘ missing: gitignored (${f.ignoredBy}), and no line copies it`,
				notReached: (f: FileFate & { fate: 'notReached' }) =>
					`✘ missing: ${f.pattern} starts with **/ and doesn’t reach into the ignored ${f.dir}/`
			},
			calls: '3 · What Claude does in the worktree',
			own: 'Your own command',
			check: {
				notChecked: 'reads aren’t checked: Claude can read your main checkout',
				passes: '✔ passes the checks (your permission rules decide next)',
				reachesMain: (p: string) =>
					`passes the checks, and writes ${p} in your main checkout: there is no git in it to catch`,
				editInMain: (p: string) => `✘ refused: ${p} is in the main checkout`,
				cwdInMain: (p: string) => `✘ refused: the command would run in the main checkout (${p})`,
				gitRedirect: (p: string) => `✘ refused: git would work on the main checkout (${p})`
			},
			exit: '4 · You exit the session',
			changed: 'The worktree has a change git sees (Claude’s edit, not committed)',
			commits: 'Claude committed on the worktree’s branch',
			named: 'You named the session (claude -n or /rename)',
			print: 'It was a claude -p run',
			outcome: {
				removed: '✔ Claude Code removes the worktree and its branch, without asking',
				prompt: 'Claude Code asks: keep the worktree or remove it?',
				kept: 'The worktree stays'
			},
			why: {
				clean: 'Nothing in it counts as work.',
				named: 'It is clean, but the session has a name, so you may want it later.',
				work: 'It holds work. Removing deletes the directory and the branch with it.',
				otherSession: 'Another session is in it.',
				nonInteractive:
					'A claude -p run has no exit prompt: nothing is cleaned up, and the lock Claude Code took stays.'
			},
			lost: (f: string[]) =>
				`Gone with the worktree if it is removed: ${f.join(', ')} (gitignored files don’t count as work).`
		},
		de: {
			start: '1 · Sitzung starten',
			name: 'Name hinter claude -w (leer: Claude Code denkt sich einen aus)',
			baseRef: 'worktree.baseRef',
			remote: 'Das Repository hat ein Remote origin',
			folder: 'Ordner',
			branch: 'Branch',
			base: 'Geht aus von',
			fromRemote: (ref: string) => `${ref}, wie das Remote ihn hat`,
			fromHead: (fallback: boolean) =>
				fallback
					? 'deinem lokalen HEAD (kein Remote, von dem er abzweigen kann)'
					: 'deinem lokalen HEAD',
			generated: 'ein erzeugter Name',
			unpushed: (msg: string, yes: boolean) =>
				`Dein nicht gepushter Commit „${msg}“: ${yes ? 'im Worktree' : 'nicht im Worktree'}`,
			uncommitted: (f: string) => `Deine nicht committete Änderung an ${f}: nicht im Worktree`,
			files: '2 · Deine Dateien im Worktree',
			include: '.worktreeinclude',
			fate: {
				checkedOut: () => '✔ ausgecheckt: git verfolgt sie',
				copied: (f: FileFate & { fate: 'copied' }) =>
					`✔ kopiert: von git ignoriert, und Zeile ${f.line} (${f.pattern}) passt`,
				missing: (f: FileFate & { fate: 'missing' }) =>
					`✘ fehlt: von git ignoriert (${f.ignoredBy}), und keine Zeile kopiert sie`,
				notReached: (f: FileFate & { fate: 'notReached' }) =>
					`✘ fehlt: ${f.pattern} beginnt mit **/ und reicht nicht in das ignorierte ${f.dir}/`
			},
			calls: '3 · Was Claude im Worktree tut',
			own: 'Dein eigener Befehl',
			check: {
				notChecked: 'Lesen wird nicht geprüft: Claude kann deinen Haupt-Checkout lesen',
				passes: '✔ kommt durch die Prüfungen (danach entscheiden deine Berechtigungsregeln)',
				reachesMain: (p: string) =>
					`kommt durch die Prüfungen und schreibt ${p} in deinen Haupt-Checkout: kein git darin, das sie fangen könnten`,
				editInMain: (p: string) => `✘ abgelehnt: ${p} liegt im Haupt-Checkout`,
				cwdInMain: (p: string) => `✘ abgelehnt: der Befehl liefe im Haupt-Checkout (${p})`,
				gitRedirect: (p: string) => `✘ abgelehnt: git würde im Haupt-Checkout arbeiten (${p})`
			},
			exit: '4 · Du beendest die Sitzung',
			changed: 'Der Worktree hat eine Änderung, die git sieht (Claudes Edit, nicht committet)',
			commits: 'Claude hat auf dem Branch des Worktrees committet',
			named: 'Du hast der Sitzung einen Namen gegeben (claude -n oder /rename)',
			print: 'Es war ein Lauf mit claude -p',
			outcome: {
				removed: '✔ Claude Code entfernt den Worktree und seinen Branch, ohne zu fragen',
				prompt: 'Claude Code fragt: Worktree behalten oder entfernen?',
				kept: 'Der Worktree bleibt'
			},
			why: {
				clean: 'Nichts darin zählt als Arbeit.',
				named:
					'Er ist sauber, aber die Sitzung hat einen Namen, also willst du ihn vielleicht später noch.',
				work: 'Er enthält Arbeit. Entfernen löscht das Verzeichnis und den Branch mitsamt der Arbeit.',
				otherSession: 'Eine andere Sitzung ist darin.',
				nonInteractive:
					'Ein Lauf mit claude -p hat keine Rückfrage beim Beenden: Nichts wird aufgeräumt, und die Sperre, die Claude Code gesetzt hat, bleibt.'
			},
			lost: (f: string[]) =>
				`Weg mit dem Worktree, wenn er entfernt wird: ${f.join(', ')} (ignorierte Dateien zählen nicht als Arbeit).`
		}
	};
	const s = $derived(L[lang]);

	let name = $state(worktreeName);
	let baseRef = $state<'fresh' | 'head'>('fresh');
	let remote = $state(repo.remote);
	let include = $state(startInclude);
	let command = $state(ownCommand);
	let changed = $state(true);
	let commits = $state(false);
	let named = $state(false);
	let print = $state(false);

	const r = $derived(
		play({
			name,
			baseRef,
			remote,
			include,
			command,
			exit: { interactive: !print, named, changed, commits }
		})
	);

	function fateText(f: FileFate): string {
		const t = s.fate;
		switch (f.fate) {
			case 'checkedOut':
				return t.checkedOut();
			case 'copied':
				return t.copied(f);
			case 'missing':
				return t.missing(f);
			case 'notReached':
				return t.notReached(f);
		}
	}
	function checkText(c: Check): string {
		if (c.result === 'notChecked') return s.check.notChecked;
		if (c.result === 'passes')
			return c.reachesMain ? s.check.reachesMain(c.reachesMain) : s.check.passes;
		return s.check[c.reason](c.path);
	}
	const checkTone = (c: Check) =>
		c.result === 'blocked'
			? 'bad'
			: c.result === 'notChecked'
				? 'idle'
				: c.reachesMain
					? 'warn'
					: 'good';
	const callText = (c: (typeof r.calls)[number]['call']) =>
		c.tool === 'Bash' ? `Bash(${c.command})` : `${c.tool}(${c.path})`;
	const exitTone = $derived(
		r.exit.outcome === 'removed' ? 'good' : r.exit.outcome === 'prompt' ? 'warn' : 'idle'
	);
</script>

<div class="lesson">
	<section>
		<h3>{s.start}</h3>
		<div class="controls">
			<label for="wt-name">{s.name}</label>
			<div class="cmd">
				<code>claude -w</code><input id="wt-name" bind:value={name} spellcheck="false" />
			</div>
			<label for="wt-base">{s.baseRef}</label>
			<select id="wt-base" bind:value={baseRef}>
				<option value="fresh">"fresh"</option>
				<option value="head">"head"</option>
			</select>
			<label class="check"><input type="checkbox" bind:checked={remote} /> {s.remote}</label>
		</div>
		<dl class="card good">
			<dt>{s.folder}</dt>
			<dd>
				<code>{r.started.dir}/</code>{#if r.started.generated}
					({s.generated}){/if}
			</dd>
			<dt>{s.branch}</dt>
			<dd><code>{r.started.branch}</code></dd>
			<dt>{s.base}</dt>
			<dd>
				{r.started.base.from === 'remote'
					? s.fromRemote(r.started.base.ref)
					: s.fromHead(r.started.base.fallback)}
			</dd>
		</dl>
		<p class="meta">{s.unpushed(mainState.unpushed, r.hasUnpushed)}</p>
		<p class="meta">{s.uncommitted(mainState.uncommitted)}</p>
	</section>

	<section>
		<h3>{s.files}</h3>
		<label for="wt-include"><code>{s.include}</code></label>
		<textarea id="wt-include" rows="3" bind:value={include} spellcheck="false"></textarea>
		{#each r.files as f (f.path)}
			<p class="card {f.fate === 'checkedOut' || f.fate === 'copied' ? 'good' : 'bad'}">
				<code>{f.path}</code> · {fateText(f)}
			</p>
		{/each}
	</section>

	<section>
		<h3>{s.calls}</h3>
		{#each r.calls as c (c.id)}
			<p class="card {checkTone(c.check)}">
				<code>{callText(c.call)}</code><br />{checkText(c.check)}
			</p>
		{/each}
		<label for="wt-own">{s.own}</label>
		<input id="wt-own" bind:value={command} spellcheck="false" />
		<p class="card {checkTone(r.own)}">{checkText(r.own)}</p>
	</section>

	<section>
		<h3>{s.exit}</h3>
		<label class="check"><input type="checkbox" bind:checked={changed} /> {s.changed}</label>
		<label class="check"><input type="checkbox" bind:checked={commits} /> {s.commits}</label>
		<label class="check"><input type="checkbox" bind:checked={named} /> {s.named}</label>
		<label class="check"><input type="checkbox" bind:checked={print} /> {s.print}</label>
		<div class="card {exitTone}">
			<p class="status">{s.outcome[r.exit.outcome]}</p>
			<p>{s.why[r.exit.why]}</p>
			{#if r.exit.outcome !== 'kept' && r.exit.lost.length}
				<p class="meta">{s.lost(r.exit.lost)}</p>
			{/if}
		</div>
	</section>
</div>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem 1.5rem;
		margin: 1.5rem 0;
		align-items: start;
	}
	@media (max-width: 900px) {
		.lesson {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	section {
		display: grid;
		gap: 0.45rem;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	label[for] {
		display: block;
		font-weight: 600;
		font-size: 0.9rem;
		margin: 0.3rem 0 0.1rem;
	}
	.controls {
		display: grid;
		gap: 0.3rem;
	}
	.cmd code {
		white-space: nowrap;
	}
	.cmd {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	input:not([type]),
	select,
	textarea {
		width: 100%;
		box-sizing: border-box;
		font-family: var(--mono);
		font-size: 0.8rem;
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-2);
		color: var(--ink);
	}
	select {
		width: auto;
		justify-self: start;
	}
	textarea {
		resize: vertical;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		font-size: 0.9rem;
	}
	code {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.lesson p.card,
	.lesson .card p,
	.lesson dd,
	.lesson dt {
		margin: 0;
		font-size: 0.88rem;
	}
	.lesson p.meta {
		margin: 0;
		color: var(--ink-2);
		font-size: 0.85rem;
	}
	.lesson p.status {
		font-weight: 600;
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.2rem 0.8rem;
		margin: 0.3rem 0;
	}
	dt {
		font-weight: 600;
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
	.card.warn {
		--c: var(--series-2);
	}
	.card.bad {
		--c: var(--critical);
	}
</style>
