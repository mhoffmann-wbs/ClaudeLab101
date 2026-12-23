// The permission prompt: which answers it offers for a call that asks, which rules "Yes, and don't ask
// again" saves, and what each answer does to the call and to Claude's turn.
//
// Docs: permissions#permission-system (the table's "don't ask again" column, where saved rules go,
// one-time-only prompts), #add-a-comment-when-you-answer-a-permission-prompt (Tab, what Yes/No with
// and without a comment do), #compound-commands (one rule per subcommand that needs approval, up to
// 5), #wildcard-patterns (the dialog writes the space-separated `prefix *` form), #exec-wrappers-and-
// find-actions; permission-modes#switch-permission-modes ("Yes, and switch to auto mode");
// interactive-mode#general-controls (`Esc` on a prompt is No without a comment; `Shift+Tab` on a file
// prompt picks the rest-of-session option); settings#where-claude-code-looks-for-each-file.
//
// Assumed or left out:
// - The prefix a saved Bash rule names. The docs' only example is `npm test` → `Bash(npm test *)`;
//   here every subcommand that needs approval becomes `Bash(<subcommand> *)`, after wrappers are
//   stripped. Real prompts may offer a shorter prefix for commands with arguments, so the modules use
//   commands where the two agree.
// - What the rest-of-session option on a file prompt covers beyond the file in front of you; the docs
//   say only "until session end". It is reported as session-scoped and never saved.
// - `cd` out of the working directories saving a Read rule for that path; WebSearch's prompt;
//   prompts for MCP, browser and PowerShell tools; prompts forced by hooks; the VS Code card that lets
//   you pick the destination file.
// - A critical-path removal saves no rule (no allow rule could approve it), and its prompt offers
//   only the one-time Yes (assumed).

import { execOrFindAction, stripCommand } from './bash.ts';
import type { Mode, Outcome, ToolCall } from './types.ts';

/** The answers a prompt can take. `esc` is pressing Esc on the prompt. */
export type Answer = 'yes' | 'yesSave' | 'yesSession' | 'yesAuto' | 'no' | 'noComment' | 'esc';

export interface Prompt {
	/** The kind of prompt: a Bash command, a file edit or write, a web fetch, or another tool. */
	kind: 'bash' | 'file' | 'fetch' | 'other';
	/** The answers offered, in the order the prompt lists them (`esc` always works). */
	answers: Answer[];
	/** For `yesSave`: the allow rules it writes to `.claude/settings.local.json`. */
	saves: string[];
	/** Why the prompt offers only a one-time Yes, if it does. */
	oneTimeOnly?: 'execOrFindAction' | 'criticalPath';
}

export interface PromptContext {
	mode: Mode;
	/** Auto mode is available to this session (account, model and settings allow it). */
	autoAvailable: boolean;
}

/** Up to 5 rules for one compound command (P#compound-commands). */
export const MAX_SAVED = 5;

/** The prompt for a call that `decide` answered with `ask`; undefined for any other outcome. */
export function promptFor(
	call: ToolCall,
	outcome: Outcome,
	ctx: PromptContext
): Prompt | undefined {
	if (outcome.decision !== 'ask') return undefined;
	if (call.tool === 'Bash' && 'command' in call) return bashPrompt(call.command, outcome, ctx);
	if ((call.tool === 'Edit' || call.tool === 'Write') && 'path' in call)
		return { kind: 'file', answers: ['yes', 'yesSession', 'no', 'noComment', 'esc'], saves: [] };
	if (call.tool === 'WebFetch' && 'url' in call) {
		// WebFetch prompts take no comment (P#add-a-comment…); approvals save per domain (P#permission-system).
		const host = hostOf(call.url);
		return {
			kind: 'fetch',
			answers: host ? ['yes', 'yesSave', 'no', 'esc'] : ['yes', 'no', 'esc'],
			saves: host ? [`WebFetch(domain:${host})`] : []
		};
	}
	return { kind: 'other', answers: ['yes', 'no', 'noComment', 'esc'], saves: [] };
}

function bashPrompt(command: string, outcome: Outcome, ctx: PromptContext): Prompt {
	const parts = outcome.parts ?? [];
	// "Yes, and switch to auto mode": Bash prompts in Manual and acceptEdits mode when auto mode is
	// available, but not on a prompt an ask rule forces (M#switch-permission-modes).
	const auto =
		ctx.autoAvailable &&
		(ctx.mode === 'default' || ctx.mode === 'acceptEdits') &&
		outcome.reason !== 'askRule';
	const tail: Answer[] = [...(auto ? (['yesAuto'] as Answer[]) : []), 'no', 'noComment', 'esc'];

	const critical = parts.some((p) => p.critical);
	const wrapped = parts.some((p) => !p.allowedBy && execOrFindAction(p.matched));
	if (critical || wrapped)
		return {
			kind: 'bash',
			answers: ['yes', ...tail],
			saves: [],
			oneTimeOnly: critical ? 'criticalPath' : 'execOrFindAction'
		};

	// One rule per subcommand that needs approval; the read-only ones and those already allowed
	// need none (P#compound-commands). An ask rule decides before the parts are judged: the prompt it
	// forces still offers the option (settings#permission-rules-combine-differently-than-you-expected),
	// and the whole command is saved (assumed).
	const needing = parts.length
		? parts.filter((p) => !p.allowedBy).map((p) => stripCommand(p.text, 'allow').command)
		: [stripCommand(command, 'allow').command];
	const saves = [...new Set(needing.map((c) => `Bash(${c} *)`))].slice(0, MAX_SAVED);
	return {
		kind: 'bash',
		answers: saves.length ? ['yes', 'yesSave', ...tail] : ['yes', ...tail],
		saves
	};
}

function hostOf(url: string): string | undefined {
	try {
		return new URL(url).hostname || undefined;
	} catch {
		return undefined;
	}
}

export interface Effect {
	/** The call runs. */
	runs: boolean;
	/** Claude goes on with the turn (with your comment, after a No with one). */
	continues: boolean;
	/** Rules written to `.claude/settings.local.json` at the repository root. */
	saved: string[];
	/** The approval holds for the rest of this session only. */
	session: boolean;
	/** The session switches to this mode. */
	switchesTo?: 'auto';
}

/**
 * What an answer does (P#add-a-comment-when-you-answer-a-permission-prompt): Yes runs the call; No
 * with a comment sends the comment to Claude as the reason and Claude continues; No without one, and
 * Esc, stop the turn (on a prompt from the main conversation).
 */
export function effectOf(answer: Answer, prompt: Prompt): Effect {
	const base = { saved: [] as string[], session: false };
	switch (answer) {
		case 'yes':
			return { ...base, runs: true, continues: true };
		case 'yesSave':
			return { ...base, runs: true, continues: true, saved: prompt.saves };
		case 'yesSession':
			return { ...base, runs: true, continues: true, session: true };
		case 'yesAuto':
			return { ...base, runs: true, continues: true, switchesTo: 'auto' };
		case 'noComment':
			return { ...base, runs: false, continues: true };
		case 'no':
		case 'esc':
			return { ...base, runs: false, continues: false };
	}
}

/** `.claude/settings.local.json` with the saved rules added to `permissions.allow` (no duplicates). */
export function saveToLocal(file: string | undefined, rules: string[]): string {
	const json = file?.trim() ? JSON.parse(file) : {};
	const permissions = (json.permissions ??= {});
	const allow: string[] = (permissions.allow ??= []);
	for (const r of rules) if (!allow.includes(r)) allow.push(r);
	return JSON.stringify(json, null, 2);
}
