// Output styles: what a style file sets, which style a command or the `outputStyle` setting picks, what
// it does to the system prompt, where its instructions sit in the context and who follows them.
//
// Docs (output-styles, see CC_VERSION in sim/version.ts):
// - #built-in-output-styles: Default adds no style instructions; Proactive, Concise, Explanatory and
//   Learning keep Claude Code's standard instructions and add their own.
// - #change-your-output-style: `/output-style <style>` ignores case and saves the choice to
//   `.claude/settings.local.json`; the `outputStyle` field must match the style name's case. A switch
//   mid-session applies from your next message. Style files are read when Claude Code starts.
// - #create-a-custom-output-style: user, project and managed `output-styles/` folders; project styles
//   load from every `.claude/output-styles/` between the working directory and the repository root,
//   the one closest to the working directory wins a name. The file name is the style name unless
//   `name` sets one.
// - #frontmatter: all fields optional; a misspelled field is ignored; YAML that doesn't
//   parse loads the style under its file name with no fields set; `keep-coding-instructions` defaults
//   to false.
// - #how-output-styles-work: on the full system prompt a custom style leaves out the software
//   engineering section unless `keep-coding-instructions: true`; the shorter prompt has no such
//   section, so the field changes nothing there. Styles reach the main conversation and a fork, not
//   other subagents.
// - env-vars (CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT): unset, Haiku 4.5, Sonnet 5, Opus 4.7 and earlier
//   models in those families use the full prompt, newer models the shorter one; `1` = shorter,
//   `0`/`false`/`no`/`off` = full.
// - prompt-caching#changing-output-style: a style chosen mid-session arrives as a message in the
//   conversation, so the cached system prompt and history stay as they are.
// - context-window#what-survives-compaction: the output style still applies after a compaction.
//
// Assumed (the docs don't say): an `outputStyle` value that names no style (wrong case included)
// leaves the session in Default; `/output-style` with an unknown name changes nothing; the command
// saves the style's name as the docs write it. Left out: which of two styles with the same name wins
// across user, project, managed and plugin levels, `force-for-plugin`, the menus (`/config`, VS Code),
// Remote Control's built-in-only list, `--system-prompt`, and the built-in styles' own text.

import { readYaml } from '#lib/sim/agents/define.ts';

export const BUILT_IN = ['default', 'Proactive', 'Concise', 'Explanatory', 'Learning'] as const;
export type BuiltInName = (typeof BUILT_IN)[number];

export const FIELDS = ['name', 'description', 'keep-coding-instructions', 'force-for-plugin'];

export type Frontmatter = 'ok' | 'none' | 'yamlError';

export interface StyleDef {
	name: string;
	description?: string;
	/** Built-ins keep the coding instructions; a custom style only with `keep-coding-instructions`. */
	keepCodingInstructions: boolean;
	builtIn: boolean;
	/** A custom style's instructions (the Markdown after the frontmatter). */
	body: string;
	frontmatter: Frontmatter;
	/** Fields Claude Code doesn't know (`keep_coding_instructions`): ignored without an error. */
	unknown: string[];
	/** For a project style: the folder it came from, relative to the repository root. */
	dir?: string;
}

export const builtIns: StyleDef[] = BUILT_IN.map((name) => ({
	name,
	keepCodingInstructions: true,
	builtIn: true,
	body: '',
	frontmatter: 'ok',
	unknown: []
}));

function bool(v: unknown): boolean | undefined {
	const s = String(v).toLowerCase();
	if (s === 'true') return true;
	if (s === 'false') return false;
	return undefined;
}

/** A style file, `<file>.md` in an `output-styles/` folder. */
export function parseStyle(text: string, fileName: string): StyleDef {
	const lines = text.replace(/\r\n/g, '\n').split('\n');
	let fields: Record<string, unknown> = {};
	let body = lines.join('\n');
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
	const str = (k: string) =>
		fields[k] === undefined || Array.isArray(fields[k]) ? undefined : String(fields[k]);
	return {
		name: str('name') ?? fileName.replace(/\.md$/, ''),
		description: str('description'),
		keepCodingInstructions: bool(fields['keep-coding-instructions']) ?? false,
		builtIn: false,
		body: body.replace(/^\n+/, '').replace(/\s+$/, ''),
		frontmatter,
		unknown: Object.keys(fields).filter((k) => !FIELDS.includes(k))
	};
}

/**
 * The styles you can pick: the built-ins, then project styles from every `.claude/output-styles/`
 * between the working directory and the repository root (`dir` relative to the root, '' for the root
 * itself). Of two with the same name, the one closest to the working directory wins.
 */
export function catalog(
	files: { dir: string; fileName: string; text: string }[],
	cwd = ''
): StyleDef[] {
	const depth = (dir: string) => (dir ? dir.split('/').length : 0);
	const onPath = (dir: string) => dir === '' || cwd === dir || cwd.startsWith(`${dir}/`);
	const byName = new Map<string, StyleDef>();
	for (const f of files.filter((f) => onPath(f.dir)).sort((a, b) => depth(a.dir) - depth(b.dir))) {
		const def = { ...parseStyle(f.text, f.fileName), dir: f.dir };
		byName.set(def.name, def);
	}
	return [...builtIns, ...byName.values()];
}

export type Pick =
	| { how: 'command'; value: string }
	/** `outputStyle` in a settings file (the effective value). */
	| { how: 'setting'; value: string };

export interface Picked {
	style: StyleDef;
	/** The value names no style: Default for a setting, nothing changes for the command. */
	unknown: boolean;
	/** What the command writes to `.claude/settings.local.json`. */
	saves?: { file: '.claude/settings.local.json'; outputStyle: string };
}

export function pick(styles: StyleDef[], p: Pick, current = builtIns[0]): Picked {
	const value = p.value.trim();
	const found =
		p.how === 'command'
			? styles.find((s) => s.name.toLowerCase() === value.toLowerCase())
			: styles.find((s) => s.name === value);
	if (!found) return { style: p.how === 'command' ? current : builtIns[0], unknown: true };
	return {
		style: found,
		unknown: false,
		saves:
			p.how === 'command'
				? { file: '.claude/settings.local.json', outputStyle: found.name }
				: undefined
	};
}

export type PromptKind = 'full' | 'short';

/** env-vars: which models use the full system prompt when CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT is unset. */
export function fullByDefault(model: string): boolean {
	const m = /^claude-(haiku|sonnet|opus)-(\d+)(?:-(\d+))?/.exec(model);
	if (!m) return false;
	const v = Number(m[2]) + Number(m[3] ?? 0) / 10;
	const last = { haiku: 4.5, sonnet: 5, opus: 4.7 }[m[1] as 'haiku' | 'sonnet' | 'opus'];
	return v <= last;
}

export function promptKind(
	model: string,
	simpleEnv?: string
): { kind: PromptKind; why: 'model' | 'env' } {
	const v = simpleEnv?.trim().toLowerCase();
	if (v === '1') return { kind: 'short', why: 'env' };
	if (v && ['0', 'false', 'no', 'off'].includes(v)) return { kind: 'full', why: 'env' };
	return { kind: fullByDefault(model) ? 'full' : 'short', why: 'model' };
}

export type CodingWhy =
	| 'shortPrompt' // the shorter prompt has no such section
	| 'builtIn' // Default and the built-in styles keep it
	| 'kept' // keep-coding-instructions: true
	| 'dropped'; // a custom style without it

export interface SystemPrompt {
	kind: PromptKind;
	kindWhy: 'model' | 'env';
	coding: boolean;
	codingWhy: CodingWhy;
	/** The style adds instructions (every style but Default). */
	styleInstructions: boolean;
}

/** #how-output-styles-work: the system prompt a session starts with. */
export function systemPrompt(style: StyleDef, model: string, simpleEnv?: string): SystemPrompt {
	const { kind, why } = promptKind(model, simpleEnv);
	const styleInstructions = style.name !== 'default' || !style.builtIn;
	let codingWhy: CodingWhy;
	if (kind === 'short') codingWhy = 'shortPrompt';
	else if (style.builtIn) codingWhy = 'builtIn';
	else codingWhy = style.keepCodingInstructions ? 'kept' : 'dropped';
	return {
		kind,
		kindWhy: why,
		coding: codingWhy === 'builtIn' || codingWhy === 'kept',
		codingWhy,
		styleInstructions
	};
}

/** Where the style's instructions sit: chosen before the session starts, or switched during it. */
export function placement(when: 'start' | 'switch'): 'systemPrompt' | 'message' {
	return when === 'start' ? 'systemPrompt' : 'message';
}

export type Reader = 'main' | 'fork' | 'subagent';

/** Does the style shape this conversation's responses? */
export function follows(reader: Reader): boolean {
	return reader !== 'subagent';
}
