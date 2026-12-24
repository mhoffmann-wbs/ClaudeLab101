// Models: what an alias runs on, which source picks the session's model, its context window, and the
// effort levels and thinking it allows.
//
// Docs (model-config, see CC_VERSION in sim/version.ts; Opus and Sonnet 5.6 need v2.1.354, newer
// than CC_VERSION: the simulator follows the docs):
// - #model-aliases: on the Anthropic API `opus` = Opus 5.6, `sonnet` = Sonnet 5.6, `haiku` = Haiku
//   5.5, `fable` = Fable 5.2, `best` = `opus`; `opusplan` plans on `opus` and runs on `sonnet`;
//   `<alias>[1m]` asks for the 1M variant, with no effect on models that already have 1M.
// - #setting-your-model: `/model` > `--model` > ANTHROPIC_MODEL > the `model` setting >
//   ANTHROPIC_DEFAULT_MODEL (#set-a-default-model-for-new-sessions: ignored when it is `default`,
//   `inherit`, `opusplan` or `haiku`) > the account's default.
// - #default-model-setting: Pro, Max, Ultra, Team and the API → Opus 5.6; Enterprise → Opus 5.5; a
//   `claude setup-token` token on a machine with no login (CI) → Sonnet 5.6.
// - #extended-context: Fable, Sonnet 5 and later, Haiku 5.5 and Opus 4.7 and later have 1M natively;
//   Opus 4.6 and Sonnet 4.6 only as `[1m]`; others 200K. #turn-off-1m-context: the variable holds
//   every model at 200K. (Compaction: sim/context `compactWindow`.)
// - #adjust-effort-level: levels per model; a level the model lacks runs as the highest supported
//   level at or below it; order env > in-session pick > `--effort` > settings > the model's default
//   (`medium` for Fable 5.2, Opus 5.5+, Sonnet 5.5+, Haiku 5.5; `xhigh` for Opus 4.7; `high` for the
//   rest of the table). `max` isn't accepted in settings.
// - #where-you-cant-turn-thinking-off: Opus 5.5+, Sonnet 5.5+, Haiku 5.5 and Fable models.
//
// - settings-reference#effortlevel, #modelsettings and model-config#adjust-effort-level (step 4): a
//   model's `modelSettings` entry beats the top-level `effortLevel` in the same file; across files the
//   highest-precedence file that sets either (for that model) decides. A top-level `effortLevel` in the
//   user file is ignored for Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2 and newer. Assumed: a
//   `modelSettings` key matches when it resolves (as an alias or ID, `[1m]` dropped) to the model.
//
// Left out: other providers and gateways, organization defaults, allowlists and effort caps, fast
// mode, fallback models, resumed sessions, a default recorded on an Enterprise account, PreModelSwitch
// hooks, ultracode and ultrathink, `modelSettings` per model, mistyped IDs.

import type { Source } from '../permissions/types.ts';

export type Family = 'opus' | 'sonnet' | 'haiku' | 'fable';

export interface ModelId {
	family: Family;
	/** 5.6 → 5.6, 4.7 → 4.7, 5 → 5. */
	version: number;
	/** The `[1m]` suffix. */
	oneM: boolean;
}

export function parseModel(id: string): ModelId | undefined {
	const m = /^claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d))?(\[1m\])?$/.exec(id.trim());
	if (!m) return undefined;
	return {
		family: m[1] as Family,
		version: Number(m[2]) + Number(m[3] ?? 0) / 10,
		oneM: !!m[4]
	};
}

/** #model-aliases, Anthropic API row. */
export const ALIASES: Record<'opus' | 'best' | 'sonnet' | 'haiku' | 'fable', string> = {
	opus: 'claude-opus-5-6',
	best: 'claude-opus-5-6',
	sonnet: 'claude-sonnet-5-6',
	haiku: 'claude-haiku-5-5',
	fable: 'claude-fable-5-2'
};

export type Account = 'subscription' | 'enterprise' | 'ciToken';

/** #default-model-setting */
export const ACCOUNT_DEFAULT: Record<Account, string> = {
	subscription: 'claude-opus-5-6',
	enterprise: 'claude-opus-5-5',
	ciToken: 'claude-sonnet-5-6'
};

/** A 1M window without `[1m]` (#extended-context). */
export function native1M(id: string): boolean {
	const m = parseModel(id);
	if (!m) return false;
	if (m.family === 'fable') return true;
	if (m.family === 'sonnet') return m.version >= 5;
	if (m.family === 'haiku') return m.version >= 5.5;
	return m.version >= 4.7;
}

export interface Resolved {
	/** The model ID the session runs on (outside plan mode). */
	model: string;
	/** `opusplan`: the model in plan mode. */
	planModel?: string;
	/** `[1m]` on a model that has 1M anyway: no effect. */
	suffixIgnored?: boolean;
}

/** An alias or a model name → the model it runs on. `default` takes the account's default. */
export function resolveModel(value: string, account: Account = 'subscription'): Resolved {
	const v = value.trim();
	const suffix = /\[1m\]$/.test(v);
	const base = v.replace(/\[1m\]$/, '');
	if (base === 'opusplan') {
		const add = (id: string) => (suffix && !native1M(id) ? `${id}[1m]` : id);
		return { model: add(ALIASES.sonnet), planModel: add(ALIASES.opus) };
	}
	const id =
		base === 'default' ? ACCOUNT_DEFAULT[account] : (ALIASES[base as keyof typeof ALIASES] ?? base);
	if (!suffix) return { model: id };
	if (native1M(id)) return { model: id, suffixIgnored: true };
	return { model: `${id}[1m]` };
}

export type ModelSource = 'slash' | 'flag' | 'env' | 'setting' | 'defaultEnv' | 'account';

export interface ModelSources {
	/** `/model <value>` during the session. */
	slash?: string;
	/** `claude --model <value>` */
	flag?: string;
	/** ANTHROPIC_MODEL */
	env?: string;
	/** The `model` field of the effective settings. */
	setting?: string;
	/** ANTHROPIC_DEFAULT_MODEL */
	defaultEnv?: string;
	account: Account;
}

/** #setting-your-model: the first source that sets a model wins. */
export function sessionModel(s: ModelSources): Resolved & { from: ModelSource; value: string } {
	const ignoredDefault = ['default', 'inherit', 'opusplan', 'haiku'];
	const order: [ModelSource, string | undefined][] = [
		['slash', s.slash],
		['flag', s.flag],
		['env', s.env],
		['setting', s.setting],
		[
			'defaultEnv',
			s.defaultEnv && !ignoredDefault.includes(s.defaultEnv.trim()) ? s.defaultEnv : undefined
		]
	];
	const hit = order.find(([, v]) => v?.trim());
	const [from, value] = hit ? [hit[0], hit[1]!.trim()] : (['account', 'default'] as const);
	return { ...resolveModel(value, s.account), from, value };
}

/** The context window in tokens (#extended-context, #turn-off-1m-context). */
export function contextWindow(id: string, disable1M = false): number {
	if (disable1M) return 200_000;
	const m = parseModel(id);
	if (!m) return 200_000;
	if (native1M(id)) return 1_000_000;
	if (m.oneM && m.version >= 4.6 && (m.family === 'opus' || m.family === 'sonnet'))
		return 1_000_000;
	return 200_000;
}

export const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type Effort = (typeof LEVELS)[number];

/** #adjust-effort-level: the levels a model supports ([] = no effort). */
export function effortLevels(id: string): Effort[] {
	const m = parseModel(id);
	if (!m) return [];
	const all = [...LEVELS];
	if (m.family === 'fable') return all;
	if (m.family === 'opus' && m.version >= 4.7) return all;
	if (m.family === 'sonnet' && m.version >= 5) return all;
	if (m.family === 'haiku' && m.version === 5.5) return all;
	if ((m.family === 'opus' || m.family === 'sonnet') && m.version === 4.6)
		return ['low', 'medium', 'high', 'max'];
	return [];
}

/** The model's own default effort, when nothing else sets one. */
export function defaultEffort(id: string): Effort | undefined {
	const m = parseModel(id);
	if (!m || !effortLevels(id).length) return undefined;
	if (m.family === 'fable' && m.version === 5.2) return 'medium';
	if ((m.family === 'opus' || m.family === 'sonnet') && m.version >= 5.5) return 'medium';
	if (m.family === 'haiku' && m.version === 5.5) return 'medium';
	if (m.family === 'opus' && m.version === 4.7) return 'xhigh';
	return 'high';
}

export type EffortSource = 'env' | 'session' | 'flag' | 'setting' | 'model';

export interface EffortSources {
	/** CLAUDE_CODE_EFFORT_LEVEL */
	env?: Effort;
	/** `/effort`, the `/model` picker, Shift+Up/Down. */
	session?: Effort;
	/** `--effort` */
	flag?: Effort;
	/** `effortLevel` or the level saved for the model (`max` isn't accepted there). */
	setting?: Exclude<Effort, 'max'>;
}

export interface EffortResult {
	/** undefined: the model takes no effort level. */
	level?: Effort;
	/** The level you asked for, when the model ran a lower one. */
	asked?: Effort;
	from?: EffortSource;
}

export function sessionEffort(id: string, s: EffortSources): EffortResult {
	const levels = effortLevels(id);
	if (!levels.length) return {};
	const order: [EffortSource, Effort | undefined][] = [
		['env', s.env],
		['session', s.session],
		['flag', s.flag],
		['setting', s.setting]
	];
	const hit = order.find(([, v]) => v);
	if (!hit) return { level: defaultEffort(id), from: 'model' };
	const [from, asked] = hit as [EffortSource, Effort];
	const level = [...levels].reverse().find((l) => LEVELS.indexOf(l) <= LEVELS.indexOf(asked))!;
	return level === asked ? { level, from } : { level, asked, from };
}

/** #where-you-cant-turn-thinking-off */
export function thinkingCanBeOff(id: string): boolean {
	const m = parseModel(id);
	if (!m) return true;
	if (m.family === 'fable') return false;
	if (m.family === 'haiku') return m.version < 5.5;
	return m.version < 5.5;
}

/** settings-reference#effortlevel: models whose top-level `effortLevel` in the user file is ignored. */
export function userEffortIgnored(id: string): boolean {
	const m = parseModel(id);
	if (!m) return false;
	if (m.family === 'fable') return m.version >= 5.2;
	return m.version >= 5.5;
}

export interface SettingsEffort {
	level?: Exclude<Effort, 'max'>;
	/** The file that decides, and the key it uses. */
	source?: Source;
	key?: 'modelSettings' | 'effortLevel';
	/** The user file's top-level `effortLevel`, ignored for this model. */
	userIgnored?: boolean;
}

const SETTABLE = ['low', 'medium', 'high', 'xhigh'];
const FILE_ORDER: Source[] = ['managed', 'cli', 'local', 'project', 'user'];
const isObj = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const bare = (id: string) => id.replace(/\[1m\]$/, '');

/**
 * The effort level the settings files give a model (#modelsettings): `files` are the parsed settings
 * files by level. Feed `level` to sessionEffort as `setting`.
 */
export function settingsEffort(
	id: string,
	files: Partial<Record<Source, unknown>>
): SettingsEffort {
	let userIgnored = false;
	for (const source of FILE_ORDER) {
		const file = files[source];
		if (!isObj(file)) continue;
		const ms = isObj(file.modelSettings) ? file.modelSettings : {};
		const entry = Object.entries(ms).find(
			([key, v]) => isObj(v) && bare(resolveModel(key).model) === bare(id)
		)?.[1] as Record<string, unknown> | undefined;
		if (entry && SETTABLE.includes(entry.effortLevel as string))
			return { level: entry.effortLevel as SettingsEffort['level'], source, key: 'modelSettings' };
		if (SETTABLE.includes(file.effortLevel as string)) {
			if (source === 'user' && userEffortIgnored(id)) {
				userIgnored = true;
				continue;
			}
			return { level: file.effortLevel as SettingsEffort['level'], source, key: 'effortLevel' };
		}
	}
	return userIgnored ? { userIgnored } : {};
}
