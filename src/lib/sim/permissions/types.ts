// The contract of the permission simulator. Pure data: the UI words outcomes from `reason` codes.
//
// Docs: https://code.claude.com/docs/en/permissions and …/permission-modes (Claude Code, see
// CC_VERSION in sim/version.ts). What the simulator leaves out is listed in decide.ts.

/** The permission modes the simulator models. `plan` and `auto` involve a classifier and come later. */
export type Mode = 'default' | 'acceptEdits' | 'dontAsk' | 'bypassPermissions';
export const modes: Mode[] = ['default', 'acceptEdits', 'dontAsk', 'bypassPermissions'];

export type RuleKind = 'deny' | 'ask' | 'allow';

/** Where a rule comes from. A `/path` pattern anchors differently per source. */
export type Source = 'managed' | 'cli' | 'local' | 'project' | 'user';

export interface Rule {
	kind: RuleKind;
	/** The rule as written, e.g. `Bash(npm run *)`. */
	text: string;
	/** The tool-name part, e.g. `Bash`, `mcp__github__*`. */
	tool: string;
	/** The part in parentheses; undefined for a bare tool name (`Bash`, `Bash(*)`). */
	specifier?: string;
	source: Source;
}

export type ToolCall =
	| { tool: 'Bash'; command: string }
	| { tool: 'Read' | 'Edit' | 'Write'; path: string }
	| { tool: 'WebFetch'; url: string }
	| { tool: string; input?: Record<string, unknown> };

/** Where the session runs. All paths absolute, POSIX. */
export interface Env {
	/** The directory Claude Code was started in: the primary working directory. */
	cwd: string;
	home: string;
}

export type Decision = 'allow' | 'ask' | 'deny';

/** Why a call got its decision. One code per path through `decide`; the UI words them. */
export type Reason =
	| 'denyRule' // a deny rule matched
	| 'askRule' // an ask rule matched
	| 'askRuleDontAsk' // an ask rule matched, and dontAsk turns the prompt into a denial
	| 'readDenyBlocksEdit' // a Read deny rule also blocks writing the same path
	| 'protectedPath' // a write to a protected path: prompts in default/acceptEdits
	| 'protectedPathDontAsk'
	| 'protectedPathBypass'
	| 'allowRule' // every part matched an allow rule (or needed no approval)
	| 'readOnly' // a built-in read-only command, or a read in the working directory
	| 'acceptEdits' // acceptEdits mode approves edits and filesystem commands in the working directory
	| 'bypass' // bypassPermissions approves everything that isn't denied or an ask rule
	| 'prompt' // nothing approves it: default and acceptEdits ask you
	| 'dontAsk'; // nothing approves it, and dontAsk denies instead of asking

/** How one part of a compound Bash command was judged. */
export interface PartOutcome {
	/** The subcommand as Claude wrote it. */
	text: string;
	/** The command the rules were matched against, after wrappers and variables were stripped. */
	matched: string;
	/** Allowed on its own: by this rule, as read-only, or by acceptEdits. Undefined: needs approval. */
	allowedBy?: Rule | 'readOnly' | 'acceptEdits';
}

export interface Outcome {
	decision: Decision;
	reason: Reason;
	/** The rule that decided, if one did. */
	rule?: Rule;
	/** For Bash: every subcommand of a compound command, in order. */
	parts?: PartOutcome[];
	/** For Bash: the command couldn't be split (e.g. a dangling `&&`), so allow rules don't apply. */
	unparseable?: boolean;
}
