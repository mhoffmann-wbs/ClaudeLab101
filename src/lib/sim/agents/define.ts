// Subagent definitions: a `.claude/agents/*.md` file or an `--agents` JSON entry, and which one wins
// when several share a name.
//
// Docs (sub-agents, see CC_VERSION in sim/version.ts):
// - #frontmatter-reference: only `name` and `description` are required; field names are camelCase and
//   an unknown field is ignored without an error; `tools` and `disallowedTools` take a comma-separated
//   string or a YAML list; the body is the system prompt.
// - #subagent-files-claude-code-skips: no `name` (documentation), an opening `---` that isn't the first
//   line (documentation), a `name` starting with `-`, containing `:` or longer than 256 characters,
//   a `name` without `description`, YAML that doesn't parse.
// - #choose-the-subagent-scope: managed (1) > `--agents` (2) > `.claude/agents/` (3) >
//   `~/.claude/agents/` (4) > plugin (5); `--agents` ignores `color` and `experimental`.
// - #built-in-subagents: Explore, Plan and general-purpose; a user or project subagent named `Explore`
//   overrides the built-in.
//
// The YAML reader is small: `key: value` lines, `key:` followed by `- item` lines, quoted strings,
// `true`/`false` and numbers; a line it can't read, a tab indent or an unclosed quote is a parse
// error. Left out: plugin subagents (scoped names, their ignored fields), nested `.claude/agents/`
// directories (closest wins), `--add-dir` agents, two files with one name in the same directory,
// maps such as `hooks`, `mcpServers` and `experimental` (kept as present, not read).

export type AgentSource = 'managed' | 'cli' | 'project' | 'user' | 'builtin';

/** Lower is stronger (#choose-the-subagent-scope); built-ins come last. */
export const priority: Record<AgentSource, number> = {
	managed: 1,
	cli: 2,
	project: 3,
	user: 4,
	builtin: 6
};

export const FIELDS = [
	'name',
	'description',
	'tools',
	'disallowedTools',
	'model',
	'permissionMode',
	'maxTurns',
	'autoCompactWindow',
	'skills',
	'mcpServers',
	'hooks',
	'memory',
	'background',
	'omitClaudeMd',
	'effort',
	'isolation',
	'color',
	'initialPrompt',
	'experimental'
] as const;

export interface AgentDef {
	name: string;
	description: string;
	source: AgentSource;
	/** Where it came from: a file path, `--agents` or `built-in`. */
	origin: string;
	prompt: string;
	tools?: string[];
	disallowedTools?: string[];
	model?: string;
	permissionMode?: string;
	skills?: string[];
	background?: boolean;
	omitClaudeMd?: boolean;
	/** Fields Claude Code doesn't recognize (a typo such as `disallowed-tools`): ignored. */
	unknown: string[];
	/** Fields recognized but ignored for this source (`color`, `experimental` in `--agents`). */
	ignored: string[];
}

export type SkipReason =
	| 'noFrontmatter' // no frontmatter, or `---` not on the first line: documentation
	| 'noName' // frontmatter without `name`: documentation
	| 'badName' // starts with `-`, contains `:`, or longer than 256 characters
	| 'noDescription'
	| 'yamlError';

export type Parsed =
	{ ok: true; def: AgentDef } | { ok: false; origin: string; reason: SkipReason };

type Value = string | number | boolean | string[];

/** Reads the frontmatter block; undefined when a line doesn't parse. */
export function readYaml(block: string): Record<string, Value> | undefined {
	const out: Record<string, Value> = {};
	let list: string | undefined;
	for (const line of block.split('\n')) {
		if (!line.trim() || line.trim().startsWith('#')) continue;
		if (/^\t/.test(line)) return undefined;
		const item = /^\s+-\s+(.*)$/.exec(line);
		if (item && list) {
			const v = scalar(item[1]);
			if (v === undefined) return undefined;
			(out[list] as string[]).push(String(v));
			continue;
		}
		if (/^\s/.test(line)) {
			// An indented line under a map key (hooks:, mcpServers:): kept as present, not read.
			if (list && Array.isArray(out[list]) && (out[list] as string[]).length === 0) {
				out[list] = '(map)';
				list = undefined;
			}
			if (!list) continue;
			return undefined;
		}
		const kv = /^([A-Za-z_][\w-]*):(?:\s+(.*))?$/.exec(line);
		if (!kv) return undefined;
		list = undefined;
		if (kv[2] === undefined || kv[2].trim() === '') {
			out[kv[1]] = [];
			list = kv[1];
			continue;
		}
		const v = scalar(kv[2]);
		if (v === undefined) return undefined;
		out[kv[1]] = v;
	}
	return out;
}

function scalar(raw: string): string | number | boolean | undefined {
	const s = raw.trim();
	if (/^["']/.test(s)) {
		const q = s[0];
		if (s.length < 2 || !s.endsWith(q)) return undefined;
		return s.slice(1, -1);
	}
	if (s === 'true') return true;
	if (s === 'false') return false;
	if (/^-?\d+$/.test(s)) return Number(s);
	if (s.startsWith('[')) {
		if (!s.endsWith(']')) return undefined;
		return s.slice(1, -1);
	}
	return s;
}

/** `Read, Grep` or a YAML list or `[Read, Grep]` → names. */
function listOf(v: Value | undefined): string[] | undefined {
	if (v === undefined) return undefined;
	if (Array.isArray(v)) return v.map((s) => s.trim()).filter(Boolean);
	return String(v)
		.split(',')
		.map((s) => s.trim().replace(/^["']|["']$/g, ''))
		.filter(Boolean);
}

function badName(name: string): boolean {
	return name.startsWith('-') || name.includes(':') || name.length > 256;
}

function build(
	fields: Record<string, Value | unknown>,
	prompt: string,
	source: AgentSource,
	origin: string
): AgentDef {
	const known = new Set<string>(FIELDS);
	const str = (k: string) => (fields[k] === undefined ? undefined : String(fields[k]));
	const bool = (k: string) => (fields[k] === undefined ? undefined : fields[k] === true);
	const ignored = source === 'cli' ? ['color', 'experimental'].filter((k) => k in fields) : [];
	return {
		name: String(fields.name),
		description: String(fields.description),
		source,
		origin,
		prompt,
		tools: listOf(fields.tools as Value | undefined),
		disallowedTools: listOf(fields.disallowedTools as Value | undefined),
		model: str('model'),
		permissionMode: str('permissionMode'),
		skills: listOf(fields.skills as Value | undefined),
		background: bool('background'),
		omitClaudeMd: bool('omitClaudeMd'),
		unknown: Object.keys(fields).filter(
			(k) => !known.has(k) && !(source === 'cli' && k === 'prompt')
		),
		ignored
	};
}

/** A file in `.claude/agents/`, `~/.claude/agents/` or the managed `agents` directory. */
export function parseAgentFile(text: string, source: AgentSource, origin: string): Parsed {
	const lines = text.replace(/\r\n/g, '\n').split('\n');
	if (lines[0] !== '---') return { ok: false, origin, reason: 'noFrontmatter' };
	const end = lines.indexOf('---', 1);
	if (end < 0) return { ok: false, origin, reason: 'yamlError' };
	const fields = readYaml(lines.slice(1, end).join('\n'));
	if (!fields) return { ok: false, origin, reason: 'yamlError' };
	if (fields.name === undefined) return { ok: false, origin, reason: 'noName' };
	if (badName(String(fields.name))) return { ok: false, origin, reason: 'badName' };
	if (fields.description === undefined) return { ok: false, origin, reason: 'noDescription' };
	return {
		ok: true,
		def: build(
			fields,
			lines
				.slice(end + 1)
				.join('\n')
				.trim(),
			source,
			origin
		)
	};
}

/** The `--agents` JSON: each key a name, each value a definition with `prompt` for the body. */
export function parseAgentsFlag(json: string): Parsed[] {
	let obj: Record<string, Record<string, unknown>>;
	try {
		obj = JSON.parse(json);
	} catch {
		return [{ ok: false, origin: '--agents', reason: 'yamlError' }];
	}
	return Object.entries(obj).map(([name, v]) => {
		if (badName(name)) return { ok: false, origin: '--agents', reason: 'badName' } as Parsed;
		if (v.description === undefined)
			return { ok: false, origin: '--agents', reason: 'noDescription' } as Parsed;
		return {
			ok: true,
			def: build({ ...v, name }, String(v.prompt ?? ''), 'cli', '--agents')
		} as Parsed;
	});
}

/** The built-in subagents the lessons use (#built-in-subagents). */
export const builtins: AgentDef[] = [
	{
		name: 'Explore',
		description: 'Fast agent for searching and analyzing codebases.',
		disallowedTools: ['Edit', 'Write', 'NotebookEdit']
	},
	{
		name: 'Plan',
		description: 'Planning agent for designing implementations in plan mode.',
		disallowedTools: ['Edit', 'Write', 'NotebookEdit']
	},
	{
		name: 'general-purpose',
		description: 'Capable agent for complex, multi-step tasks.'
	}
].map((b) => ({
	...b,
	source: 'builtin',
	origin: 'built-in',
	prompt: '',
	unknown: [],
	ignored: []
}));

export interface Registry {
	/** The definition in use, by name. */
	agents: Map<string, AgentDef>;
	/** Definitions a stronger scope with the same name hides. */
	shadowed: { def: AgentDef; by: AgentDef }[];
	skipped: { origin: string; reason: SkipReason }[];
}

/** Every definition by name, the strongest scope winning (#choose-the-subagent-scope). */
export function resolveAgents(parsed: Parsed[]): Registry {
	const defs = [...builtins, ...parsed.flatMap((p) => (p.ok ? [p.def] : []))];
	const skipped = parsed.flatMap((p) => (p.ok ? [] : [{ origin: p.origin, reason: p.reason }]));
	const agents = new Map<string, AgentDef>();
	for (const d of defs) {
		const cur = agents.get(d.name);
		if (!cur || priority[d.source] < priority[cur.source]) agents.set(d.name, d);
	}
	const shadowed = defs
		.filter((d) => agents.get(d.name) !== d)
		.map((d) => ({ def: d, by: agents.get(d.name)! }));
	return { agents, shadowed, skipped };
}
