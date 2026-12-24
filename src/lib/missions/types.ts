// Missions: a Night Train job, goals checked live against the simulators, progressive hints.
// UI-free; `missions.test.ts` plays every mission (its start misses a goal, its solution reaches all).
//
// You solve a mission by editing the files of a Config Lab setup (lib/lab/files.ts). A goal is a check
// over what the simulators make of that setup (missions/check.ts), so any setup that gets the
// outcome counts, not only the reference solution.
import type { Localized } from '#lib/i18n/langs.ts';
import type { FileKey } from '#lib/lab/files.ts';
import type { Setup } from '#lib/lab/setup.ts';
import type { HookedReason } from '#lib/sim/hooks/run.ts';
import type { MentionKind, PathOnlyReason } from '#lib/sim/mentions/mentions.ts';
import type { Account, Effort } from '#lib/sim/models/models.ts';
import type { Decision, Mode, Source, ToolCall } from '#lib/sim/permissions/types.ts';
import type { Json } from '#lib/sim/settings/resolve.ts';
import type { Status as ServerStatus } from '#lib/sim/mcp/servers.ts';
import type { MarketplaceStatus, PluginStatus } from '#lib/sim/plugins/plugins.ts';
import type { OutputFormat } from '#lib/sim/headless/run.ts';

/** A machine for a plugin check: the marketplaces it knows and the plugins installed on it. */
export interface Machine {
	/** A teammate's clone: only the managed and project settings files are theirs too. */
	teammate?: boolean;
	known: string[];
	installed: string[];
}

export type Check =
	/**
	 * What Claude Code decides for a call (lib/lab/run.ts → runScenario). `reasons`: only these
	 * reasons count (for example `hookDeny`: the hook blocks it, not a rule). `source`: the rule that
	 * decides must be written at this settings level.
	 */
	| { kind: 'call'; call: ToolCall; decision: Decision; reasons?: HookedReason[]; source?: Source }
	/**
	 * Is a piece of instructions in context (sim/memory → loadMemory): at launch, or once Claude has
	 * touched `after` (a path relative to the repo). `text` finds the piece in a loaded file's text.
	 */
	| {
			kind: 'memory';
			after?: { tool: 'Read' | 'Edit' | 'Write'; path: string };
			text: RegExp;
			loaded: boolean;
	  }
	/**
	 * The model and effort a session starts with (sim/models), from the settings files, optionally
	 * with launch flags. `model`: the model ID it must run on; `effort`: the level it must run at.
	 */
	| {
			kind: 'session';
			flags?: { model?: string; effort?: Effort };
			account?: Account;
			model?: string;
			/** The `model` value must come from this settings file. */
			modelSource?: Source;
			effort?: Effort;
	  }
	/** The permission mode a session starts in without a flag (sim/settings/mode), optionally from `source`. */
	| { kind: 'mode'; mode: Mode; source?: Source }
	/**
	 * One settings file holds this value at a dotted key path (the file as written, not the merge).
	 * No `value`: the key must not be set there.
	 */
	| { kind: 'setting'; source: Source; path: string; value?: Json }
	/**
	 * A skill (`path`: its SKILL.md, relative to the repo) and a message you send (sim/skills).
	 * `runs`: whether the skill runs for it (nobody refused, no injected command aborted).
	 * `refused`: whether whoever invokes it for this message may not.
	 * `injects`: an injected command that must run, as it reads after the arguments are in.
	 */
	| {
			kind: 'skill';
			path: string;
			message: string;
			runs: boolean;
			/** The skill must be refused before it renders (who may invoke it), not abort later. */
			refused?: boolean;
			injects?: string;
	  }
	/**
	 * What `@target` in your prompt brings in (sim/mentions), on the starter repo's files: the file's
	 * contents, a listing, or only the path (with `reason`, why).
	 */
	| { kind: 'mention'; target: string; is: MentionKind; reason?: PathOnlyReason }
	/**
	 * A subagent by name, from the setup's `.claude/agents/` files (sim/agents): it must load,
	 * have (`has`) or lack (`lacks`) these tools, and run on `model` under a main session on `parent`.
	 */
	| {
			kind: 'agent';
			name: string;
			has?: string[];
			lacks?: string[];
			model?: string;
			parent?: string;
	  }
	/**
	 * A server in the setup's `.mcp.json` (sim/mcp → loadServers) at the start of an interactive
	 * session: its status, optionally with the settings file whose approval decides.
	 */
	| { kind: 'server'; name: string; status: ServerStatus; approvalFrom?: Source }
	/**
	 * What a session on `machine` makes of the setup's plugin settings (sim/plugins → loadPlugins):
	 * a plugin's status (one no file mentions and nobody installed counts as off), or a marketplace's.
	 * `from`: the settings file that decides.
	 */
	| {
			kind: 'plugin';
			machine: Machine;
			id?: string;
			status?: PluginStatus;
			marketplace?: string;
			marketplaceStatus?: MarketplaceStatus;
			from?: Source;
	  }
	/**
	 * The `claude` command in a script of the setup (`script`, relative to the repo), run with the
	 * setup's settings files (sim/headless → runHeadless): whether `call` runs, or what stdout is.
	 */
	| { kind: 'headless'; script: string; call?: ToolCall; runs?: boolean; output?: OutputFormat };

export interface Goal {
	id: string;
	label: Localized;
	check: Check;
}

export interface Mission {
	/** Unique and stable (progress is stored under it): '<chapter>-<slug>'. */
	id: string;
	chapter: string;
	title: Localized;
	/** Paragraphs separated by a blank line; `code` and **bold** are allowed (see ui/RichText). */
	story: Localized;
	/** The setup the mission opens with. */
	start(): Setup;
	/** The file the editor opens first. */
	open: FileKey;
	goals: Goal[];
	/** Shown one at a time, from a nudge to nearly the answer. */
	hints: Localized[];
	/** The reference solution: the files it writes over `start()`, as their whole text. */
	solution: Partial<Record<FileKey, string>>;
	success: Localized;
}
