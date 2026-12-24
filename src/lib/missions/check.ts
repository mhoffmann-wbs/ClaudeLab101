// Checking a setup against a mission's goals. Pure, used by the mission page and the tests. Every
// outcome comes from the simulators: runScenario for calls (the same record the Config Lab shows),
// loadMemory for instructions (with claudeMdExcludes from the effective settings, as runScenario).

import { writeFile, type FileKey } from '#lib/lab/files.ts';
import { runScenario, type ScenarioRecord } from '#lib/lab/run.ts';
import type { Setup } from '#lib/lab/setup.ts';
import { loadMemory, type LoadedMemory } from '#lib/sim/memory/load.ts';
import { resolvePath } from '#lib/sim/permissions/paths.ts';
import {
	sessionEffort,
	sessionModel,
	settingsEffort,
	type EffortResult,
	type SettingsEffort
} from '#lib/sim/models/models.ts';
import type { Mode, Source } from '#lib/sim/permissions/types.ts';
import { startingMode, type StartingMode } from '#lib/sim/settings/mode.ts';
import { resolveSettings, valueAt, type Json } from '#lib/sim/settings/resolve.ts';
import type { Check, Goal, Mission } from './types.ts';

export type GoalState =
	| { kind: 'call'; ok: boolean; record: ScenarioRecord }
	/** `files`: the loaded files that hold the text (absolute paths). */
	| { kind: 'memory'; ok: boolean; files: string[] }
	| {
			kind: 'session';
			ok: boolean;
			model: ReturnType<typeof sessionModel> & { file?: Source };
			effort: EffortResult & { settings: SettingsEffort };
	  }
	| { kind: 'mode'; ok: boolean; start: StartingMode & { mode: Mode } }
	/** `value`: what the file holds there now (undefined: not set, or the file doesn't parse). */
	| { kind: 'setting'; ok: boolean; value?: Json };

/** A settings file's JSON, or undefined when it is empty or broken (the resolver ignores it then). */
function parsed(text: string | undefined): unknown {
	if (!text?.trim()) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

function at(value: unknown, path: string): Json | undefined {
	let v = value;
	for (const key of path.split('.')) {
		if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
		v = (v as Record<string, unknown>)[key];
	}
	return v as Json | undefined;
}

/** The instruction files in context at launch, or once Claude has touched `after`. */
export function memoryAt(setup: Setup, after?: Extract<Check, { kind: 'memory' }>['after']) {
	const resolved = resolveSettings(setup.settings, { trusted: setup.trusted });
	const excludes = valueAt(resolved, 'claudeMdExcludes');
	return loadMemory(
		new Map(Object.entries(setup.memory)),
		{ cwd: setup.cwd, home: setup.home },
		{
			touched: after ? [{ tool: after.tool, path: resolvePath(setup.cwd, after.path) }] : [],
			excludes: Array.isArray(excludes) ? excludes.map(String) : []
		}
	);
}

export function checkGoal(setup: Setup, check: Check): GoalState {
	if (check.kind === 'call') {
		const record = runScenario(setup, check.call);
		const ok =
			record.decision === check.decision &&
			(!check.reasons || check.reasons.includes(record.reason)) &&
			(!check.source || record.rule?.source === check.source);
		return { kind: 'call', ok, record };
	}
	if (check.kind === 'session') {
		const resolved = resolveSettings(setup.settings, { trusted: setup.trusted });
		const setting = valueAt(resolved, 'model');
		const model = sessionModel({
			account: check.account ?? 'subscription',
			flag: check.flags?.model,
			setting: typeof setting === 'string' ? setting : undefined
		});
		const files = Object.fromEntries(
			Object.entries(setup.settings).map(([level, text]) => [level, parsed(text)])
		);
		const fromSettings = settingsEffort(model.model, files);
		const effort = sessionEffort(model.model, {
			flag: check.flags?.effort,
			setting: fromSettings.level
		});
		const file = model.from === 'setting' ? resolved.from['model'] : undefined;
		const ok =
			(!check.model || model.model === check.model) &&
			(!check.modelSource || file === check.modelSource) &&
			(!check.effort || effort.level === check.effort);
		return {
			kind: 'session',
			ok,
			model: { ...model, file },
			effort: { ...effort, settings: fromSettings }
		};
	}
	if (check.kind === 'mode') {
		const start = startingMode(resolveSettings(setup.settings, { trusted: setup.trusted }));
		const ok = start.mode === check.mode && (!check.source || start.modeFrom === check.source);
		return { kind: 'mode', ok, start };
	}
	if (check.kind === 'setting') {
		const value = at(parsed(setup.settings[check.source]), check.path);
		return { kind: 'setting', ok: JSON.stringify(value) === JSON.stringify(check.value), value };
	}
	const files = memoryAt(setup, check.after)
		.loaded.filter((m: LoadedMemory) => check.text.test(m.text))
		.map((m) => m.path);
	return { kind: 'memory', ok: files.length > 0 === check.loaded, files };
}

export function checkGoals(setup: Setup, goals: Goal[]): Record<string, GoalState> {
	return Object.fromEntries(goals.map((g) => [g.id, checkGoal(setup, g.check)]));
}

/** The mission's start with its reference solution written in. */
export function solvedSetup(mission: Mission): Setup {
	const setup = mission.start();
	for (const [key, text] of Object.entries(mission.solution))
		writeFile(setup, key as FileKey, text ?? '');
	return setup;
}
