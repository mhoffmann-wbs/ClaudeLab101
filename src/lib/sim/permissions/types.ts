// The contract of the permission simulator. Pure data: the UI words outcomes from `reason` codes.
//
// Docs: https://code.claude.com/docs/en/permissions and …/permission-modes (Claude Code, see
// CC_VERSION in sim/version.ts). What the simulator leaves out is listed in decide.ts.

/**
 * The permission modes the simulator models. `plan` is modelled as it runs without the auto mode
 * classifier (auto mode unavailable or `useAutoModeDuringPlan` off); `auto` needs the classifier and
 * isn't modelled.
 */
export type Mode = 'default' | 'acceptEdits' | 'plan' | 'dontAsk' | 'bypassPermissions';
export const modes: Mode[] = ['default', 'acceptEdits', 'plan', 'dontAsk', 'bypassPermissions'];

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
	/** Written as `Tool(*)`: the same as the bare name, except for file-tool allow rules. */
	star?: boolean;
	/** A `param:value` rule (deny and ask only): the input field and the value pattern. */
	param?: { name: string; value: string };
	/** Accepted in the settings file but never matches (e.g. an MCP allow rule with parentheses). */
	inert?: boolean;
	source: Source;
}

/** A tool call. `input` holds the other fields Claude sends, for `param:value` rules. */
export type ToolCall =
	| { tool: 'Bash'; command: string; input?: Record<string, unknown> }
	| {
			tool: 'Read' | 'Edit' | 'Write' | 'Glob' | 'Grep';
			path: string;
			input?: Record<string, unknown>;
	  }
	| { tool: 'WebFetch'; url: string; input?: Record<string, unknown> }
	| {
			tool: string;
			input?: Record<string, unknown>;
			/** An MCP tool whose `tools/list` entry sets `_meta["anthropic/requiresUserInteraction"]`. */
			requiresUserInteraction?: boolean;
	  };

/** Where the session runs. All paths absolute, POSIX. */
export interface Env {
	/** The directory Claude Code was started in: the primary working directory. */
	cwd: string;
	home: string;
	/** `--add-dir` and `permissions.additionalDirectories`, absolute. */
	additionalDirectories?: string[];
	/** `permissions.blockReadsOutsideWorkingDirectories`. */
	blockReadsOutside?: boolean;
	/** `permissions.blockWritesOutsideWorkingDirectories`. */
	blockWritesOutside?: boolean;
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
	| 'dontAsk' // nothing approves it, and dontAsk denies instead of asking
	| 'noApproval' // the tool needs no approval (starting a subagent)
	| 'planEdit' // plan mode: an edit waits for you (or the plan) whatever the allow rules say
	| 'criticalPath' // rm/rmdir on a critical path: no allow rule or mode approves it
	| 'criticalPathDontAsk'
	| 'userInteraction' // AskUserQuestion: never auto-approved
	| 'userInteractionDontAsk'
	| 'mcpInteraction' // an MCP tool marked requiresUserInteraction: prompts on every call
	| 'mcpInteractionDontAsk'
	| 'outsideBlocked' // a file tool outside the working directories while a block-outside key is on
	| 'redirectTarget' // a redirect or tee target needs its own approval (an edit outside what's allowed)
	| 'redirectDenied'; // a redirect or tee target matches an Edit (or Read) deny rule

/** How one part of a compound Bash command was judged. */
export interface PartOutcome {
	/** The subcommand as Claude wrote it. */
	text: string;
	/** The command the rules were matched against, after wrappers and variables were stripped. */
	matched: string;
	/** Allowed on its own: by this rule, as read-only, or by acceptEdits. Undefined: needs approval. */
	allowedBy?: Rule | 'readOnly' | 'acceptEdits';
	/** Files this part writes through `>`, `>>` or `tee`, resolved, and what each target needs. */
	targets?: TargetOutcome[];
	/** A critical-path removal (`rm -rf ~`): it always waits for you. */
	critical?: string;
}

/** How a redirect or `tee` target was judged (P#redirections). */
export interface TargetOutcome {
	path: string;
	write: boolean;
	/** ok: covered; ask: needs approval; deny: an Edit/Read deny rule matches. */
	verdict: 'ok' | 'ask' | 'deny';
	rule?: Rule;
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
