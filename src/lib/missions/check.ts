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
import type { Mode } from '#lib/sim/permissions/types.ts';
import { startingMode, type StartingMode } from '#lib/sim/settings/mode.ts';
import { resolveSettings, valueAt, type Json } from '#lib/sim/settings/resolve.ts';
import {
	parseAgentFile,
	resolveAgents,
	type AgentDef,
	type Registry
} from '#lib/sim/agents/define.ts';
import { subagentModel } from '#lib/sim/agents/model.ts';
import { toolPool, type ToolPool } from '#lib/sim/agents/tools.ts';
import { injectedCheck } from '#lib/sim/skills/check.ts';
import { listingEntry, parseSkill, type ListingEntry } from '#lib/sim/skills/define.ts';
import { render, whoInvokes, type Rendered, type Who } from '#lib/sim/skills/invoke.ts';
import { permissionRules, sessionEnv } from '#lib/sim/settings/resolve.ts';
import {
	mentionsDisabled,
	resolveMention,
	type DisabledBy,
	type Mention
} from '#lib/sim/mentions/mentions.ts';
import { loadServers, type Server } from '#lib/sim/mcp/servers.ts';
import { loadPlugins, type Marketplace, type Plugin } from '#lib/sim/plugins/plugins.ts';
import { runHeadless, type CallResult, type RunResult } from '#lib/sim/headless/run.ts';
import type { Source } from '#lib/sim/permissions/types.ts';
import { starterVfs } from '#lib/starter/files.ts';
import type { Check, Goal, Machine, Mission } from './types.ts';

/** The main session's model when a check doesn't name one: Opus 5.6, the subscription default. */
const PARENT = 'claude-opus-5-6';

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
	| { kind: 'setting'; ok: boolean; value?: Json }
	/** `rendered`: undefined when the skill is refused before it renders, or the file is missing. */
	| {
			kind: 'skill';
			ok: boolean;
			missing: boolean;
			who?: Who;
			rendered?: Rendered;
			listing?: ListingEntry;
	  }
	| { kind: 'mention'; ok: boolean; mention: Mention; disabled: DisabledBy }
	/** `def`: undefined when no file defines the agent (`skipped` says why a file didn't count). */
	| {
			kind: 'agent';
			ok: boolean;
			def?: AgentDef;
			pool?: ToolPool;
			model?: string;
			skipped: Registry['skipped'];
	  }
	/** `server`: undefined when `.mcp.json` doesn't define it (or doesn't parse). */
	| { kind: 'server'; ok: boolean; server?: Server }
	/** `plugin` / `marketplace`: undefined when no file mentions it and the machine doesn't have it. */
	| { kind: 'plugin'; ok: boolean; plugin?: Plugin; marketplace?: Marketplace }
	/**
	 * `run`: undefined when the script holds no `claude` command; `result`: the call's, when the
	 * command parses.
	 */
	| { kind: 'headless'; ok: boolean; command?: string; run?: RunResult; result?: CallResult };

/** An injected command's output: a stand-in, since nothing runs in the browser. */
const standIn = (command: string) => ({ exitCode: 0, output: `[output of ${command}]` });

/** The subagents the setup defines: `.claude/agents/*.md` in the repo and in your home. */
export function agentsOf(setup: Setup): Registry {
	const parsed = Object.entries(setup.files ?? {})
		.filter(([path]) => /\/\.claude\/agents\/[^/]+\.md$/.test(path))
		.map(([path, text]) =>
			parseAgentFile(text, path.startsWith(setup.cwd + '/') ? 'project' : 'user', path)
		);
	return resolveAgents(parsed);
}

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

/** The settings files a machine reads: a teammate's clone has only the managed and project files of yours. */
function machineSettings(setup: Setup, machine: Machine): Partial<Record<Source, string>> {
	if (!machine.teammate) return setup.settings;
	const { managed, project } = setup.settings;
	return { managed, project };
}

/**
 * The `claude` command in a shell script: the first line (after joining `\` continuations) that
 * starts with `claude`, comments skipped.
 */
export function commandIn(script: string): string | undefined {
	return script
		.replace(/\\\n/g, ' ')
		.split('\n')
		.map((l) => l.trim())
		.find((l) => /^claude(\s|$)/.test(l));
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
	if (check.kind === 'skill') {
		const path = resolvePath(setup.cwd, check.path);
		const text = setup.files?.[path];
		if (text === undefined) return { kind: 'skill', ok: false, missing: true };
		const def = parseSkill(text, path.split('/').at(-2) ?? '');
		const who = whoInvokes(def, check.message);
		const resolved = resolveSettings(setup.settings, { trusted: setup.trusted });
		const env = sessionEnv(resolved, { cwd: setup.cwd, home: setup.home });
		const { mode } = startingMode(resolved, setup.mode);
		const rendered = who.refused
			? undefined
			: render(def, {
					args: who.args,
					check: injectedCheck(def, permissionRules(resolved), mode, env),
					run: standIn
				});
		const runs = !!rendered?.ok;
		const injected =
			!check.injects ||
			(rendered?.ok === true &&
				rendered.injections.some((i) => i.command === check.injects && i.decision === 'allow'));
		return {
			kind: 'skill',
			ok:
				runs === check.runs &&
				injected &&
				(check.refused === undefined || !!who.refused === check.refused),
			missing: false,
			who,
			rendered,
			listing: listingEntry(def)
		};
	}
	if (check.kind === 'mention') {
		const resolved = resolveSettings(setup.settings, { trusted: setup.trusted });
		const disabled = mentionsDisabled(setup.settings);
		const mention = resolveMention(check.target, {
			cwd: setup.cwd,
			files: new Map([...starterVfs(setup.cwd), ...Object.entries(setup.memory)]),
			rules: permissionRules(resolved),
			mode: startingMode(resolved, setup.mode).mode,
			env: sessionEnv(resolved, { cwd: setup.cwd, home: setup.home }),
			disabled: disabled.disabled
		});
		const ok = mention.kind === check.is && (!check.reason || mention.reason === check.reason);
		return { kind: 'mention', ok, mention, disabled };
	}
	if (check.kind === 'agent') {
		const registry = agentsOf(setup);
		const def = registry.agents.get(check.name);
		if (!def || def.source === 'builtin')
			return { kind: 'agent', ok: false, skipped: registry.skipped };
		const pool = toolPool(def);
		const model = subagentModel({ parent: check.parent ?? PARENT, definition: def.model }).model;
		const ok =
			(check.has ?? []).every((t) => pool.tools.includes(t)) &&
			(check.lacks ?? []).every((t) => !pool.tools.includes(t)) &&
			(!check.model || model === check.model);
		return { kind: 'agent', ok, def, pool, model, skipped: registry.skipped };
	}
	if (check.kind === 'server') {
		const text = setup.files?.[resolvePath(setup.cwd, '.mcp.json')];
		const loaded = loadServers({
			servers: { project: text },
			settings: setup.settings,
			trusted: setup.trusted
		});
		const server = loaded.servers.find((x) => x.def.name === check.name);
		const ok =
			server?.status === check.status &&
			(!check.approvalFrom || server.approvalFrom === check.approvalFrom);
		return { kind: 'server', ok, server };
	}
	if (check.kind === 'plugin') {
		const loaded = loadPlugins({
			settings: machineSettings(setup, check.machine),
			trusted: setup.trusted,
			known: check.machine.known,
			installed: check.machine.installed
		});
		const plugin = check.id ? loaded.plugins.find((p) => p.id === check.id) : undefined;
		const marketplace = check.marketplace
			? loaded.marketplaces.find((m) => m.name === check.marketplace)
			: undefined;
		const ok =
			(!check.status || (plugin?.status ?? 'off') === check.status) &&
			(!check.marketplaceStatus || marketplace?.status === check.marketplaceStatus) &&
			(!check.from || (check.id ? plugin?.enabledFrom : marketplace?.from) === check.from);
		return { kind: 'plugin', ok, plugin, marketplace };
	}
	if (check.kind === 'headless') {
		const text = setup.files?.[resolvePath(setup.cwd, check.script)];
		const command = text === undefined ? undefined : commandIn(text);
		if (!command) return { kind: 'headless', ok: false };
		const run = runHeadless({
			command,
			settings: setup.settings,
			calls: check.call ? [check.call] : [],
			env: sessionEnv(resolveSettings(setup.settings, { trusted: setup.trusted }), {
				cwd: setup.cwd,
				home: setup.home
			}),
			answer: () => '…'
		});
		const result = run.results[0];
		const ok =
			!run.errors.length &&
			(check.runs === undefined || (result?.status === 'runs') === check.runs) &&
			(!check.output || (run.stdout !== undefined && run.flags.outputFormat === check.output));
		return { kind: 'headless', ok, command, run, result };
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
