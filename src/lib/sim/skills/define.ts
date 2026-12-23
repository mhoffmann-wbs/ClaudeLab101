// A skill's SKILL.md: what Claude Code reads from the frontmatter, the name you type, and what the
// skill costs before anyone invokes it (the listing entry Claude sees at startup, the `/` menu).
//
// Docs (skills, see CC_VERSION in sim/version.ts):
// - #frontmatter-reference: every field is optional, `description` recommended; a field name must
//   match exactly, an unknown one is ignored without an error; booleans also take yes/no/on/off/1/0
//   in any case; the frontmatter counts only when the opening `---` is the first line, otherwise
//   the whole file is content; YAML that doesn't parse loads the skill with no fields set. Without
//   `description` the listing uses the first non-empty line of the content. `description` plus
//   `when_to_use` is cut at 1,536 characters in the listing.
// - #how-a-skill-gets-its-command-name: in a skill directory, `name` sets the command the menu
//   shows; the directory name also invokes the skill.
// - #control-who-invokes-a-skill: `disable-model-invocation` keeps the description out of context;
//   `user-invocable: false` hides the skill from the `/` menu.
// - #override-skill-visibility-from-settings: `skillOverrides` on / name-only / user-invocable-only
//   / off; a skill absent from it is `on`.
//
// The YAML reader is sim/agents' (`key: value`, `- item` lists, `[a, b]`, quoted strings). Left out:
// where a skill lives and which of two with the same name wins (enterprise > personal > project,
// nested and `--add-dir` prefixes, plugins, synced and MCP skills), names Claude Code refuses or
// reserves, `.claude/commands/` files, the listing's total budget (1% of the window) and which
// descriptions it drops first, the exact text of a listing entry (shown here as `name: text`).

import { readYaml } from '#lib/sim/agents/define.ts';

export const FIELDS = [
	'name',
	'description',
	'when_to_use',
	'argument-hint',
	'arguments',
	'disable-model-invocation',
	'user-invocable',
	'allowed-tools',
	'disallowed-tools',
	'model',
	'effort',
	'context',
	'agent',
	'background',
	'hooks',
	'paths',
	'shell',
	'metadata',
	'license',
	'compatibility'
] as const;

/** #skill-descriptions-are-cut-short: `description` + `when_to_use` per entry. */
export const MAX_DESC_CHARS = 1536;

export type Frontmatter = 'ok' | 'none' | 'yamlError';

export interface SkillDef {
	/** The name the menu shows: `name`, or the directory name. */
	name: string;
	/** Every name that invokes it: `name` and the directory name. */
	names: string[];
	/** The text the listing shows, before the cap; '' when there is none. */
	description: string;
	descriptionFrom: 'field' | 'content' | 'none';
	whenToUse?: string;
	argumentHint?: string;
	/** Named arguments, by position. */
	arguments: string[];
	disableModelInvocation: boolean;
	userInvocable: boolean;
	allowedTools: string[];
	context?: string;
	agent?: string;
	/** The markdown after the frontmatter (the whole file without one). */
	body: string;
	frontmatter: Frontmatter;
	/** Fields Claude Code doesn't recognize (`allowed_tools`, `disable-model-invocations`): ignored. */
	unknown: string[];
}

type Value = string | number | boolean | string[];

/** #frontmatter-reference: true/false, yes/no, on/off, 1/0 in any case. */
function bool(v: Value | undefined): boolean | undefined {
	if (v === undefined || Array.isArray(v)) return undefined;
	const s = String(v).toLowerCase();
	if (['true', 'yes', 'on', '1'].includes(s)) return true;
	if (['false', 'no', 'off', '0'].includes(s)) return false;
	return undefined;
}

/** A space- or comma-separated string, `[a, b]` or a YAML list. Keeps `Bash(git add *)` whole. */
export function listOf(v: Value | undefined): string[] {
	if (v === undefined) return [];
	if (Array.isArray(v)) return v.map((s) => s.trim()).filter(Boolean);
	const out: string[] = [];
	let cur = '';
	let depth = 0;
	for (const ch of String(v)) {
		if (ch === '(') depth++;
		if (ch === ')') depth = Math.max(0, depth - 1);
		if (depth === 0 && (ch === ',' || /\s/.test(ch))) {
			if (cur) out.push(cur);
			cur = '';
		} else cur += ch;
	}
	if (cur) out.push(cur);
	return out.map((s) => s.replace(/^["']|["']$/g, ''));
}

/** `.claude/skills/<dir>/SKILL.md` (or `~/.claude/skills/…`). */
export function parseSkill(text: string, dir: string): SkillDef {
	const lines = text.replace(/\r\n/g, '\n').split('\n');
	let fields: Record<string, Value> = {};
	let body = text.replace(/\r\n/g, '\n');
	let frontmatter: Frontmatter = 'none';
	if (lines[0] === '---') {
		const end = lines.indexOf('---', 1);
		if (end > 0) {
			body = lines.slice(end + 1).join('\n');
			const read = readYaml(lines.slice(1, end).join('\n'));
			if (read) [fields, frontmatter] = [read, 'ok'];
			else frontmatter = 'yamlError';
		}
	}
	body = body.replace(/^\n+/, '').replace(/\s+$/, '');
	const str = (k: string) =>
		fields[k] === undefined || Array.isArray(fields[k]) ? undefined : String(fields[k]);
	const fieldName = str('name');
	const name = fieldName ?? dir;
	const firstLine =
		body
			.split('\n')
			.find((l) => l.trim())
			?.trim() ?? '';
	const description = str('description');
	const known = new Set<string>(FIELDS);
	return {
		name,
		names: [...new Set([name, dir])],
		description: description ?? firstLine,
		descriptionFrom: description !== undefined ? 'field' : firstLine ? 'content' : 'none',
		whenToUse: str('when_to_use'),
		argumentHint: str('argument-hint'),
		arguments: listOf(fields.arguments),
		disableModelInvocation: bool(fields['disable-model-invocation']) ?? false,
		userInvocable: bool(fields['user-invocable']) ?? true,
		allowedTools: listOf(fields['allowed-tools']),
		context: str('context'),
		agent: str('agent'),
		body,
		frontmatter,
		unknown: Object.keys(fields).filter((k) => !known.has(k))
	};
}

export type Override = 'on' | 'name-only' | 'user-invocable-only' | 'off';

export interface ListingEntry {
	/** What Claude sees of the skill before anyone invokes it. */
	shown: 'full' | 'nameOnly' | 'hidden';
	/** Why it's hidden or name-only. */
	why?: 'disableModelInvocation' | 'override';
	/** The entry's text, '' when hidden. */
	text: string;
	/** `description` + `when_to_use` went past MAX_DESC_CHARS. */
	truncated: boolean;
}

/** The skill's line in the listing Claude gets at startup (#control-who-invokes-a-skill). */
export function listingEntry(def: SkillDef, override: Override = 'on'): ListingEntry {
	if (def.disableModelInvocation)
		return { shown: 'hidden', why: 'disableModelInvocation', text: '', truncated: false };
	if (override === 'off' || override === 'user-invocable-only')
		return { shown: 'hidden', why: 'override', text: '', truncated: false };
	if (override === 'name-only')
		return { shown: 'nameOnly', why: 'override', text: def.name, truncated: false };
	const full = [def.description, def.whenToUse].filter(Boolean).join(' ');
	const truncated = full.length > MAX_DESC_CHARS;
	const desc = truncated ? full.slice(0, MAX_DESC_CHARS) : full;
	return { shown: 'full', text: desc ? `${def.name}: ${desc}` : def.name, truncated };
}

/** Is it in the `/` menu, and with which hint? */
export function menuEntry(
	def: SkillDef,
	override: Override = 'on'
): { listed: false } | { listed: true; label: string } {
	if (!def.userInvocable || override === 'off') return { listed: false };
	return {
		listed: true,
		label: `/${def.name}${def.argumentHint ? ` ${def.argumentHint}` : ''}`
	};
}
