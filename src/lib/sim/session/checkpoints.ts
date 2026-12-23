// Checkpoints and /rewind: which files a code restore puts back, which it leaves as they are, and
// which of your own changes it throws away.
//
// Docs: checkpointing#how-checkpoints-work (every prompt that starts a turn creates a checkpoint),
// #rewind-and-summarize (the menu's actions; the code options appear only when the checkpoint has
// tracked file changes to revert; restoring the conversation puts the prompt back in the input),
// #limitations: #bash-command-changes-not-tracked (a file only Bash changed stays; once Claude has
// edited a file with its file tools, later Bash changes to it are undone), #subagent-edits-not-restored
// (other subagents' edits are restored only in files Claude had already edited), #external-changes-
// can-be-lost (restoring can discard your own later changes to a file Claude edited).
//
// Model: a conversation is a list of turns, each with the file changes made during it, in order. A
// file is tracked once Claude's file tools (Edit, Write) have changed it in the conversation. Restoring
// code to checkpoint k gives every tracked file the content it had when turn k started, or, if Claude
// first edited it later, the content just before that first edit (its first snapshot).
//
// Assumed or left out: a file that Claude's Write created is deleted by a restore to a checkpoint
// before it existed (its first snapshot is "no file"); the 100-checkpoint cap and the 30-day sweep;
// messages typed mid-turn (no checkpoint of their own); foreground forked skills (their edits count as
// Claude's); symlinks and hard links; summarize. The conversation side is only "which prompts remain".

/** Who changed a file: Claude's file tools, a Bash command, a subagent, or you (or another session). */
export type Actor = 'edit' | 'bash' | 'subagent' | 'you';

export interface Change {
	path: string;
	by: Actor;
	/** The file's content afterwards; null when the change deleted it. */
	content: string | null;
}

export interface Turn {
	prompt: string;
	changes: Change[];
}

export interface Conversation {
	/** The files' contents before the first prompt (a missing path didn't exist). */
	start: Record<string, string>;
	turns: Turn[];
}

export type Files = Record<string, string | null>;

/** Every change in order, with the turn it belongs to. */
function events(conv: Conversation) {
	return conv.turns.flatMap((t, turn) => t.changes.map((c) => ({ ...c, turn })));
}

/** The files after the first `n` events. */
function stateAt(conv: Conversation, n: number): Files {
	const files: Files = { ...conv.start };
	for (const e of events(conv).slice(0, n)) files[e.path] = e.content;
	return files;
}

const get = (f: Files, p: string) => (p in f ? f[p] : null);

/** The files now, at the end of the conversation. */
export function currentFiles(conv: Conversation): Files {
	return stateAt(conv, events(conv).length);
}

/** The event index at which turn k starts: the checkpoint its prompt created. */
function checkpointIndex(conv: Conversation, k: number): number {
	return conv.turns.slice(0, k).reduce((n, t) => n + t.changes.length, 0);
}

/** Files Claude's file tools changed somewhere in the conversation, with their first edit's index. */
export function tracked(conv: Conversation): Map<string, number> {
	const first = new Map<string, number>();
	events(conv).forEach((e, i) => {
		if (e.by === 'edit' && !first.has(e.path)) first.set(e.path, i);
	});
	return first;
}

export type Verdict =
	| 'restored' // a tracked file goes back to its checkpoint content
	| 'unchanged' // tracked, but already as it was at the checkpoint
	| 'untracked'; // changed since the checkpoint, but Claude's file tools never touched it: it stays

export interface FileOutcome {
	path: string;
	verdict: Verdict;
	now: string | null;
	after: string | null;
	/** Who changed the file since the checkpoint, in order (no repeats). */
	changedBy: Actor[];
	/** A restore throws away changes you made to this file after the checkpoint. */
	losesYours: boolean;
	/** A restore undoes Bash or subagent changes (they came after Claude's first edit of the file). */
	undoesOthers: boolean;
}

/** What "Restore code" to checkpoint k does, per file that differs from the checkpoint or is tracked. */
export function restoreCode(conv: Conversation, k: number): FileOutcome[] {
	const all = events(conv);
	const at = checkpointIndex(conv, k);
	const atCheckpoint = stateAt(conv, at);
	const now = currentFiles(conv);
	const first = tracked(conv);
	const paths = [...new Set(all.slice(at).map((e) => e.path))];
	return paths.map((path) => {
		const since = all.slice(at).filter((e) => e.path === path);
		const changedBy = [...new Set(since.map((e) => e.by))];
		const edit = first.get(path);
		if (edit === undefined)
			return {
				path,
				verdict: 'untracked',
				now: get(now, path),
				after: get(now, path),
				changedBy,
				losesYours: false,
				undoesOthers: false
			};
		// The snapshot: the content at the checkpoint, or just before Claude's first edit if that came later.
		const from = Math.max(at, edit);
		const after = edit <= at ? get(atCheckpoint, path) : get(stateAt(conv, edit), path);
		const undone = all.slice(from).filter((e) => e.path === path);
		const verdict = get(now, path) === after ? 'unchanged' : 'restored';
		return {
			path,
			verdict,
			now: get(now, path),
			after,
			changedBy,
			losesYours: verdict === 'restored' && undone.some((e) => e.by === 'you'),
			undoesOthers:
				verdict === 'restored' && undone.some((e) => e.by === 'bash' || e.by === 'subagent')
		};
	});
}

export type RewindAction = 'codeAndConversation' | 'conversation' | 'code';

export interface MenuEntry {
	turn: number;
	prompt: string;
	/** Restore code and Restore code and conversation are offered (tracked changes to revert). */
	code: boolean;
}

/** The rewind menu: one entry per prompt you sent. */
export function rewindMenu(conv: Conversation): MenuEntry[] {
	return conv.turns.map((t, turn) => ({
		turn,
		prompt: t.prompt,
		code: restoreCode(conv, turn).some((f) => f.verdict === 'restored')
	}));
}

export interface Rewound {
	/** The prompts left in the conversation. */
	prompts: string[];
	/** The prompt put back into the input field, ready to edit or send again. */
	input?: string;
	files: Files;
	outcomes: FileOutcome[];
}

/** Rewind to checkpoint k (the moment turn k's prompt was sent). */
export function rewind(conv: Conversation, k: number, action: RewindAction): Rewound {
	const outcomes = action === 'conversation' ? [] : restoreCode(conv, k);
	const files = currentFiles(conv);
	for (const o of outcomes) if (o.verdict === 'restored') files[o.path] = o.after;
	const keepsConversation = action === 'code';
	return {
		prompts: conv.turns.slice(0, keepsConversation ? conv.turns.length : k).map((t) => t.prompt),
		input: keepsConversation ? undefined : conv.turns[k].prompt,
		files,
		outcomes
	};
}
