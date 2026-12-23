// From the settings files of a session to the settings in effect, with a record of where every value
// came from, what a higher level overrode and what Claude Code ignored and why.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - settings#settings-precedence: managed > command line (`--settings`) > local > project > user;
//   a key at a higher level overrides the same key lower down. Objects merge key by key (an `env`
//   block per variable: settings-reference#env).
// - settings#lists-merge-instead-of-overriding: list keys combine across files; `fallbackModel` and
//   `modelPicker` are taken whole from the highest file that sets them, and `modelPicker` is ignored
//   in project and local settings.
// - settings#exceptions-to-managed-settings-precedence: a few restrictive values hold from any scope.
//   Modelled: the "`true` from any scope" keys.
// - settings#fix-a-broken-settings-file: a file with invalid JSON is skipped as a whole; a malformed
//   permission rule is skipped and the rest of the file stays in effect.
// - settings-reference#permissions-defaultmode: `auto` and `bypassPermissions` don't take effect from
//   project or local settings.
// - permissions#project-allow-rules-and-workspace-trust: project `permissions.allow` and
//   `permissions.additionalDirectories` wait until you trust the folder (deny and ask don't). The
//   local file counts as your own (untracked); `-p` and SDK sessions count as trusted.
// - settings-reference#allowmanagedpermissionrulesonly: managed `true` drops the allow, ask and deny
//   rules of every other file.
//
// Left out: the many keys whose Scope column says user- or managed-only, `env` variables project files
// can't set or that wait for trust, the other exceptions (`crossSessionInbound`, `maxEffortLevel`,
// `useAutoModeDuringPlan`, …), schema validation of values, the order within the managed tier, a
// tracked or symlinked local file, `availableModels` and `modelSettings`.

import { expandPath } from '../permissions/paths.ts';
import { parseRule } from '../permissions/rules.ts';
import type { Env, Rule, RuleKind, Source } from '../permissions/types.ts';

/** The levels, highest precedence first. */
export const levels: Source[] = ['managed', 'cli', 'local', 'project', 'user'];

/** Where each level lives, as the docs name it. */
export const levelFile: Record<Source, string> = {
	managed: 'managed-settings.json',
	cli: '--settings',
	local: '.claude/settings.local.json',
	project: '.claude/settings.json',
	user: '~/.claude/settings.json'
};

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

export type IgnoreReason =
	| 'brokenFile' // the file isn't valid JSON: nothing in it applies
	| 'invalidRule' // a permission rule that doesn't parse: skipped, the rest applies
	| 'notFromProject' // a key or value project and local settings can't set
	| 'waitsForTrust' // project allow rules / additional directories before you trust the folder
	| 'managedRulesOnly'; // allowManagedPermissionRulesOnly drops this file's rules

export interface Ignored {
	source: Source;
	/** Dotted key path, e.g. `permissions.allow`; with `value` for a single list entry. */
	path: string;
	value?: Json;
	reason: IgnoreReason;
	/** The parser's message, for a broken file. */
	detail?: string;
}

export interface Overridden {
	source: Source;
	path: string;
	value: Json;
	/** The level whose value applies instead. */
	by: Source;
	/** The lower level won because its value is the restrictive one (an exception key). */
	restrictive?: boolean;
}

export interface Resolved {
	/** The settings in effect. */
	effective: JsonObject;
	/** For every scalar or whole value in `effective`: the level it came from. Key: dotted path. */
	from: Record<string, Source>;
	/** For every merged list in `effective`: the level of each entry, in the same order. */
	entriesFrom: Record<string, Source[]>;
	overridden: Overridden[];
	ignored: Ignored[];
}

/** List keys taken whole from the highest level instead of merged. */
const WHOLE = new Set(['fallbackModel', 'modelPicker']);
/** Keys project and local settings can't set at all (of those modelled). */
const NOT_FROM_PROJECT = new Set(['modelPicker']);
/** Keys whose `true` holds from any scope, even over a managed `false`. */
const TRUE_FROM_ANY = new Set([
	'disableClaudeAiConnectors',
	'disableRemoteControl',
	'isolatePeerMachines',
	'permissions.blockReadsOutsideWorkingDirectories',
	'permissions.blockWritesOutsideWorkingDirectories'
]);

const isObject = (v: Json | undefined): v is JsonObject =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const isProjectLevel = (s: Source) => s === 'project' || s === 'local';

export interface ResolveOptions {
	/** Has the folder been trusted? Default true (as after the dialog, or in `-p`). */
	trusted?: boolean;
}

/**
 * Resolve the settings files of a session. `files` maps a level to the file's text as written (a
 * missing level has no file). Pure: no file system.
 */
export function resolveSettings(
	files: Partial<Record<Source, string>>,
	options: ResolveOptions = {}
): Resolved {
	const trusted = options.trusted ?? true;
	const ignored: Ignored[] = [];
	const parsed: [Source, JsonObject][] = [];
	for (const source of levels) {
		const text = files[source];
		if (text === undefined || text.trim() === '') continue;
		try {
			const value = JSON.parse(text) as Json;
			if (!isObject(value)) throw new Error('A settings file holds one JSON object');
			parsed.push([source, value]);
		} catch (e) {
			ignored.push({ source, path: '', reason: 'brokenFile', detail: (e as Error).message });
		}
	}

	const managedOnly = parsed.some(
		([s, v]) => s === 'managed' && v.allowManagedPermissionRulesOnly === true
	);

	// Drop what doesn't apply, per file, before merging.
	const applicable: [Source, JsonObject][] = parsed.map(([source, obj]) => {
		const copy = structuredClone(obj);
		const perms = isObject(copy.permissions) ? copy.permissions : undefined;
		const drop = (key: string, reason: IgnoreReason, parent: JsonObject = copy) => {
			const path = parent === copy ? key : `permissions.${key}`;
			ignored.push({ source, path, value: parent[key], reason });
			delete parent[key];
		};
		if (isProjectLevel(source)) {
			for (const key of NOT_FROM_PROJECT) if (key in copy) drop(key, 'notFromProject');
			if (perms && (perms.defaultMode === 'auto' || perms.defaultMode === 'bypassPermissions'))
				drop('defaultMode', 'notFromProject', perms);
		}
		if (perms && source === 'project' && !trusted) {
			for (const key of ['allow', 'additionalDirectories'])
				if (key in perms) drop(key, 'waitsForTrust', perms);
		}
		if (perms && managedOnly && source !== 'managed') {
			for (const key of ['allow', 'ask', 'deny'])
				if (key in perms) drop(key, 'managedRulesOnly', perms);
		}
		if (perms) {
			for (const key of ['allow', 'ask', 'deny'] as const) {
				const list = perms[key];
				if (!Array.isArray(list)) continue;
				perms[key] = list.filter((entry) => {
					const ok = typeof entry === 'string' && parseRule(entry, key, source) !== undefined;
					if (!ok)
						ignored.push({
							source,
							path: `permissions.${key}`,
							value: entry,
							reason: 'invalidRule'
						});
					return ok;
				});
			}
		}
		return [source, copy];
	});

	const out: Resolved = { effective: {}, from: {}, entriesFrom: {}, overridden: [], ignored };
	// Lowest level first, so each higher level lays its values over what is there.
	for (const [source, obj] of [...applicable].reverse()) layer(out, out.effective, obj, source, '');
	return out;
}

function layer(out: Resolved, target: JsonObject, obj: JsonObject, source: Source, prefix: string) {
	for (const [key, value] of Object.entries(obj)) {
		const path = prefix ? `${prefix}.${key}` : key;
		const current = target[key];
		if (Array.isArray(value) && !WHOLE.has(path)) {
			if (Array.isArray(current)) {
				// Higher level's entries first; both stay.
				target[key] = [...value, ...current];
				out.entriesFrom[path] = [...value.map(() => source), ...out.entriesFrom[path]];
				continue;
			}
			if (current !== undefined) overrideAll(out, current, path, source);
			target[key] = [...value];
			out.entriesFrom[path] = value.map(() => source);
			delete out.from[path];
			continue;
		}
		if (isObject(value) && isObject(current)) {
			layer(out, current, value, source, path);
			continue;
		}
		if (current !== undefined) {
			if (TRUE_FROM_ANY.has(path) && current === true && value !== true) {
				// The lower level's `true` is the restrictive value and holds.
				out.overridden.push({ source, path, value, by: out.from[path], restrictive: true });
				continue;
			}
			overrideAll(out, current, path, source);
		}
		target[key] = isObject(value) ? structuredClone(value) : value;
		recordFrom(out, target[key], path, source);
	}
}

/** Everything under `path` from lower levels is overridden by `by`. */
function overrideAll(out: Resolved, value: Json, path: string, by: Source) {
	if (isObject(value)) {
		for (const [k, v] of Object.entries(value)) overrideAll(out, v, `${path}.${k}`, by);
		return;
	}
	if (Array.isArray(value) && out.entriesFrom[path]) {
		value.forEach((v, i) =>
			out.overridden.push({ source: out.entriesFrom[path][i], path, value: v, by })
		);
		delete out.entriesFrom[path];
		return;
	}
	out.overridden.push({ source: out.from[path], path, value, by });
	delete out.from[path];
}

function recordFrom(out: Resolved, value: Json, path: string, source: Source) {
	if (isObject(value)) {
		for (const [k, v] of Object.entries(value)) recordFrom(out, v, `${path}.${k}`, source);
		return;
	}
	if (Array.isArray(value) && !WHOLE.has(path)) {
		out.entriesFrom[path] = value.map(() => source);
		return;
	}
	out.from[path] = source;
}

/** The value at a dotted path of the effective settings. */
export function valueAt(resolved: Resolved, path: string): Json | undefined {
	let v: Json | undefined = resolved.effective;
	for (const key of path.split('.')) v = isObject(v) ? v[key] : undefined;
	return v;
}

/** The permission rules in effect, each with the level it came from (for `decide`). */
export function permissionRules(resolved: Resolved): Rule[] {
	const rules: Rule[] = [];
	for (const kind of ['deny', 'ask', 'allow'] as RuleKind[]) {
		const path = `permissions.${kind}`;
		const list = valueAt(resolved, path);
		if (!Array.isArray(list)) continue;
		list.forEach((text, i) => {
			const rule = parseRule(String(text), kind, resolved.entriesFrom[path][i]);
			if (rule) rules.push(rule);
		});
	}
	return rules;
}

/**
 * The session's working directories and block-outside keys from the effective settings, for
 * `decide` (permissions#working-directories). `addDirs` are the `--add-dir` paths. Relative and `~`
 * entries resolve against the primary working directory and the home directory.
 */
export function sessionEnv(resolved: Resolved, base: Env, addDirs: string[] = []): Env {
	const listed = valueAt(resolved, 'permissions.additionalDirectories');
	const dirs = [...addDirs, ...(Array.isArray(listed) ? listed.map(String) : [])].map((d) =>
		expandPath(base, d)
	);
	return {
		...base,
		additionalDirectories: [...new Set([...(base.additionalDirectories ?? []), ...dirs])],
		blockReadsOutside:
			valueAt(resolved, 'permissions.blockReadsOutsideWorkingDirectories') === true ||
			base.blockReadsOutside,
		blockWritesOutside:
			valueAt(resolved, 'permissions.blockWritesOutsideWorkingDirectories') === true ||
			base.blockWritesOutside
	};
}
