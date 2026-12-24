// Checking a setup against a mission's goals. Pure, used by the mission page and the tests. Every
// outcome comes from the simulators: runScenario for calls (the same record the Config Lab shows),
// loadMemory for instructions (with claudeMdExcludes from the effective settings, as runScenario).

import { writeFile, type FileKey } from '#lib/lab/files.ts';
import { runScenario, type ScenarioRecord } from '#lib/lab/run.ts';
import type { Setup } from '#lib/lab/setup.ts';
import { loadMemory, type LoadedMemory } from '#lib/sim/memory/load.ts';
import { resolvePath } from '#lib/sim/permissions/paths.ts';
import { resolveSettings, valueAt } from '#lib/sim/settings/resolve.ts';
import type { Check, Goal, Mission } from './types.ts';

export type GoalState =
	| { kind: 'call'; ok: boolean; record: ScenarioRecord }
	/** `files`: the loaded files that hold the text (absolute paths). */
	| { kind: 'memory'; ok: boolean; files: string[] };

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
