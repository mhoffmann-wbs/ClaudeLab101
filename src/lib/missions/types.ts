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
import type { Account, Effort } from '#lib/sim/models/models.ts';
import type { Decision, Mode, Source, ToolCall } from '#lib/sim/permissions/types.ts';
import type { Json } from '#lib/sim/settings/resolve.ts';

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
	| { kind: 'setting'; source: Source; path: string; value?: Json };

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
