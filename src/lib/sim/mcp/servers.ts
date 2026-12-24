// Which MCP servers a session loads, from which scope, and whether Claude Code connects them, asks
// you first, or leaves them out; with the `${VAR}` references in each definition expanded.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - mcp#mcp-installation-scopes: local (`~/.claude.json`, this project), project (`.mcp.json` at the
//   project root, checked in), user (`~/.claude.json`, every project).
// - mcp#scope-hierarchy-and-precedence: the same name in several scopes connects once, from the
//   highest scope (local > project > user); the whole entry is used, fields don't merge. The
//   conflict is reported when the endpoints differ (mcp#configuration-warnings).
// - mcp#project-scope: interactive sessions ask before using a `.mcp.json` server; `claude -p` and
//   SDK sessions can't ask and load it without asking. `disabledMcpjsonServers` keeps it out in
//   every mode.
// - mcp#project-server-approvals-and-workspace-trust, settings-reference#enabledmcpjsonservers,
//   #enableallprojectmcpservers, #disabledmcpjsonservers: approvals come from any settings file, but
//   until you trust the folder only from user, managed and `--settings` (the shared project file is
//   ignored, and the untracked local file waits for the trust dialog). A rejection in any file,
//   the project file included, holds over every approval. `enableAllProjectMcpServers`: in a
//   trusted folder the highest file that sets it decides (`false` over a lower `true`); untrusted,
//   a `true` in any honored file is enough. `-p` and SDK sessions count as trusted.
// - mcp#configuration-warnings: reserved names (`workspace`, `claude-in-chrome`, `computer-use`,
//   `Claude Preview`, `Claude Browser`) are skipped with a warning.
// - mcp#environment-variable-expansion-in-mcp-json: `${VAR}` and `${VAR:-default}` in `command`,
//   `args`, `env`, `url` and `headers`; unset without a default stays as written, with a warning; an
//   empty value counts as set. In a remote server's `url` and `headers` credential variables read as
//   empty and their default is ignored (mcp#credential-variables-that-read-as-empty).
//
// Left out: plugin servers, claude.ai connectors and `managedMcpServers` (matched by endpoint, not
// name), `managed-mcp.json`, `allowedMcpServers` / `deniedMcpServers`, `--mcp-config` and
// `--strict-mcp-config`, the `/mcp` toggle (`disabledMcpServers`), `bypassPermissions` with
// `skipDangerousModePermissionPrompt`, connecting and OAuth (a definition that loads is shown as
// connecting, whatever the server does), the home-directory exception for the local file, and
// whether a rejected or pending `.mcp.json` entry hands its name to a user-scope entry (the docs
// don't say; the highest definition counts here whatever its status). The credential names are the
// docs' examples, not their full list.

import type { Source } from '../permissions/types.ts';
import { levels, type Json } from '../settings/resolve.ts';

export type McpScope = 'local' | 'project' | 'user';
/** Highest precedence first. */
export const scopes: McpScope[] = ['local', 'project', 'user'];

export type Transport = 'stdio' | 'http' | 'sse' | 'ws';

export interface ServerDef {
	name: string;
	scope: McpScope;
	transport: Transport;
	command?: string;
	args?: string[];
	env?: Record<string, string>;
	url?: string;
	headers?: Record<string, string>;
}

export type Status =
	| 'connects' // loads: Claude Code connects it
	| 'asks' // a `.mcp.json` server nobody approved: the session asks you at startup
	| 'rejected'; // disabledMcpjsonServers

/** Why a `.mcp.json` server got its status. */
export type Approval =
	| 'notProject' // local and user servers need no approval
	| 'rejectedBy' // a disabledMcpjsonServers entry
	| 'enabledBy' // an enabledMcpjsonServers entry
	| 'allBy' // enableAllProjectMcpServers: true
	| 'headless' // `claude -p` / SDK: loaded without asking
	| 'nobody'; // no approval: interactive sessions ask

export type IgnoredSetting = {
	source: Source;
	key: 'enabledMcpjsonServers' | 'enableAllProjectMcpServers';
	reason: 'untrusted';
};

export interface Warning {
	kind: 'missingVar' | 'credentialEmpty' | 'conflict';
	/** The variable, or for a conflict the other scope. */
	detail: string;
}

export interface Server {
	def: ServerDef;
	status: Status;
	approval: Approval;
	/** The settings file behind `approval`, where there is one. */
	approvalFrom?: Source;
	/** The definition as the server gets it, with `${VAR}` references expanded. */
	expanded: ServerDef;
	/** Same-name entries from lower scopes that this one hides. */
	shadows: ServerDef[];
	warnings: Warning[];
}

export interface Skipped {
	name: string;
	scope: McpScope;
	reason: 'reservedName' | 'noEndpoint' | 'brokenFile';
	detail?: string;
}

export interface Loaded {
	servers: Server[];
	skipped: Skipped[];
	/** Approval settings that didn't count, and why. */
	ignored: IgnoredSetting[];
}

export interface LoadInput {
	/** Per scope, the `mcpServers` object as JSON text: `.mcp.json` holds it under `mcpServers`, the
	 * local and user scopes as `~/.claude.json` does. Either form is accepted for every scope. */
	servers: Partial<Record<McpScope, string>>;
	/** The settings files, as for resolveSettings. */
	settings?: Partial<Record<Source, string>>;
	/** Has the folder been trusted? Default true. */
	trusted?: boolean;
	/** An interactive session (true) or `claude -p` / the SDK (false). Default true. */
	interactive?: boolean;
	/** The environment Claude Code starts in. */
	env?: Record<string, string>;
}

export const RESERVED = [
	'workspace',
	'claude-in-chrome',
	'computer-use',
	'Claude Preview',
	'Claude Browser'
];
/** Read as empty in a remote server's `url` and `headers` (the docs' examples). */
export const CREDENTIAL_VARS = [
	'ANTHROPIC_API_KEY',
	'ANTHROPIC_AUTH_TOKEN',
	'AWS_BEARER_TOKEN_BEDROCK',
	'HTTPS_PROXY',
	'NPM_TOKEN'
];

type Obj = { [k: string]: Json };
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: Json | undefined): string[] | undefined =>
	Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;
const record = (v: Json | undefined): Record<string, string> | undefined =>
	isObj(v)
		? Object.fromEntries(
				Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string')
			)
		: undefined;

/** Parse one scope's servers. A missing `type` with a `command` is stdio, with a `url` http. */
export function parseServers(
	text: string,
	scope: McpScope
): { defs: ServerDef[]; skipped: Skipped[] } {
	const skipped: Skipped[] = [];
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch (e) {
		return {
			defs: [],
			skipped: [{ name: '', scope, reason: 'brokenFile', detail: (e as Error).message }]
		};
	}
	if (!isObj(value)) return { defs: [], skipped: [{ name: '', scope, reason: 'brokenFile' }] };
	const map = isObj(value.mcpServers) ? value.mcpServers : value;
	const defs: ServerDef[] = [];
	for (const [name, raw] of Object.entries(map)) {
		if (!isObj(raw)) continue;
		if (RESERVED.includes(name)) {
			skipped.push({ name, scope, reason: 'reservedName' });
			continue;
		}
		const command = typeof raw.command === 'string' ? raw.command : undefined;
		const url = typeof raw.url === 'string' ? raw.url : undefined;
		const type = raw.type;
		const transport: Transport | undefined =
			type === 'stdio' || type === 'http' || type === 'sse' || type === 'ws'
				? type
				: command
					? 'stdio'
					: url !== undefined
						? 'http'
						: undefined;
		if (!transport || (transport === 'stdio' ? !command : url === undefined)) {
			skipped.push({ name, scope, reason: 'noEndpoint' });
			continue;
		}
		const def: ServerDef = { name, scope, transport };
		if (transport === 'stdio') {
			def.command = command;
			def.args = strings(raw.args) ?? [];
			const env = record(raw.env);
			if (env) def.env = env;
		} else {
			def.url = url;
			const headers = record(raw.headers);
			if (headers) def.headers = headers;
		}
		defs.push(def);
	}
	return { defs, skipped };
}

/** One endpoint as written, to compare definitions across scopes. */
export function endpoint(def: ServerDef): string {
	return def.transport === 'stdio' ? [def.command, ...(def.args ?? [])].join(' ') : (def.url ?? '');
}

/**
 * Expand `${VAR}` and `${VAR:-default}` in one value. `remote` marks a remote server's `url` or
 * `headers`, where credential variables read as empty.
 */
export function expandValue(
	value: string,
	env: Record<string, string>,
	remote: boolean,
	warnings: Warning[]
): string {
	return value.replace(
		/\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g,
		(whole, name: string, dflt?: string) => {
			if (remote && CREDENTIAL_VARS.includes(name)) {
				if (env[name] !== undefined) warnings.push({ kind: 'credentialEmpty', detail: name });
				return '';
			}
			if (env[name] !== undefined) return env[name];
			if (dflt !== undefined) return dflt;
			warnings.push({ kind: 'missingVar', detail: name });
			return whole;
		}
	);
}

function expandDef(def: ServerDef, env: Record<string, string>, warnings: Warning[]): ServerDef {
	const remote = def.transport !== 'stdio';
	const x = (v: string, r = false) => expandValue(v, env, r, warnings);
	const mapValues = (m: Record<string, string> | undefined, r: boolean) =>
		m && Object.fromEntries(Object.entries(m).map(([k, v]) => [k, x(v, r)]));
	const out: ServerDef = { ...def };
	if (def.command !== undefined) out.command = x(def.command);
	if (def.args) out.args = def.args.map((a) => x(a));
	if (def.env) out.env = mapValues(def.env, false);
	if (def.url !== undefined) out.url = x(def.url, remote);
	if (def.headers) out.headers = mapValues(def.headers, remote);
	// A warning per variable, once.
	const seen = new Set<string>();
	for (let i = warnings.length - 1; i >= 0; i--) {
		const key = warnings[i].kind + warnings[i].detail;
		if (seen.has(key)) warnings.splice(i, 1);
		seen.add(key);
	}
	return out;
}

/** The approval settings, per file, highest first. */
function approvalFiles(settings: Partial<Record<Source, string>>) {
	const out: { source: Source; obj: Obj }[] = [];
	for (const source of levels) {
		const text = settings[source];
		if (!text?.trim()) continue;
		try {
			const obj = JSON.parse(text);
			if (isObj(obj)) out.push({ source, obj });
		} catch {
			// A broken settings file applies nothing (settings#fix-a-broken-settings-file).
		}
	}
	return out;
}

function approve(
	name: string,
	files: { source: Source; obj: Obj }[],
	trusted: boolean,
	interactive: boolean
): { status: Status; approval: Approval; approvalFrom?: Source } {
	for (const { source, obj } of files)
		if (strings(obj.disabledMcpjsonServers)?.includes(name))
			return { status: 'rejected', approval: 'rejectedBy', approvalFrom: source };
	const honored = files.filter(
		({ source }) => trusted || !(source === 'project' || source === 'local')
	);
	for (const { source, obj } of honored)
		if (strings(obj.enabledMcpjsonServers)?.includes(name))
			return { status: 'connects', approval: 'enabledBy', approvalFrom: source };
	const all = honored.filter(({ obj }) => typeof obj.enableAllProjectMcpServers === 'boolean');
	const decider = trusted ? all[0] : all.find(({ obj }) => obj.enableAllProjectMcpServers === true);
	if (decider?.obj.enableAllProjectMcpServers === true)
		return { status: 'connects', approval: 'allBy', approvalFrom: decider.source };
	if (!interactive) return { status: 'connects', approval: 'headless' };
	return { status: 'asks', approval: 'nobody' };
}

/** Load the servers of a session. Pure: no file system, no connections. */
export function loadServers(input: LoadInput): Loaded {
	const interactive = input.interactive ?? true;
	// `-p` and SDK sessions count as trusted (permissions#project-allow-rules-and-workspace-trust).
	const trusted = !interactive || (input.trusted ?? true);
	const env = input.env ?? {};
	const files = approvalFiles(input.settings ?? {});

	const ignored: IgnoredSetting[] = [];
	if (!trusted)
		for (const { source, obj } of files)
			if (source === 'project' || source === 'local')
				for (const key of ['enabledMcpjsonServers', 'enableAllProjectMcpServers'] as const)
					if (key in obj) ignored.push({ source, key, reason: 'untrusted' });

	const skipped: Skipped[] = [];
	const byName = new Map<string, ServerDef[]>();
	for (const scope of scopes) {
		const text = input.servers[scope];
		if (!text?.trim()) continue;
		const parsed = parseServers(text, scope);
		skipped.push(...parsed.skipped);
		for (const def of parsed.defs) byName.set(def.name, [...(byName.get(def.name) ?? []), def]);
	}

	const servers: Server[] = [];
	for (const [, defs] of byName) {
		const [def, ...shadows] = defs;
		const warnings: Warning[] = [];
		for (const s of shadows)
			if (endpoint(s) !== endpoint(def)) warnings.push({ kind: 'conflict', detail: s.scope });
		const expanded = expandDef(def, env, warnings);
		const decided =
			def.scope === 'project'
				? approve(def.name, files, trusted, interactive)
				: { status: 'connects' as const, approval: 'notProject' as const };
		servers.push({ def, ...decided, expanded, shadows, warnings });
	}
	return { servers, skipped, ignored };
}

/** The tool name Claude sees for a server's tool (permissions#mcp). */
export const mcpToolName = (server: string, tool: string) => `mcp__${server}__${tool}`;
