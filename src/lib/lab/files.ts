// The files of a setup as the lab's file editor lists them: the five settings levels (highest
// precedence first, as the docs name each file), the instruction files (yours first, then the
// repo's top-down) and any other files of the setup (skills, agents, `.mcp.json`, scripts). Pure; FileEditor.svelte reads
// and writes the setup through these keys.

import type { Source } from '#lib/sim/permissions/types.ts';
import { levelFile, levels } from '#lib/sim/settings/resolve.ts';
import type { Setup } from './setup.ts';

export type FileLanguage = 'json' | 'markdown' | 'text';

/** By extension: `.json` (`.mcp.json`), `.md` (skills, agents), anything else as plain text. */
export const languageOf = (path: string): FileLanguage =>
	path.endsWith('.json') ? 'json' : path.endsWith('.md') ? 'markdown' : 'text';

export type FileKey = `settings:${Source}` | `memory:${string}` | `file:${string}`;

export interface LabFile {
	key: FileKey;
	group: 'settings' | 'memory' | 'other';
	/** How the file is named: `.claude/settings.json`, `~/.claude/CLAUDE.md`, `migrations/CLAUDE.md`. */
	name: string;
	language: FileLanguage;
	level?: Source;
	text: string;
}

/** A path as you'd write it: relative to the start directory, or from `~`. */
export function shortPath(setup: Pick<Setup, 'cwd' | 'home'>, path: string): string {
	if (path.startsWith(setup.cwd + '/')) return path.slice(setup.cwd.length + 1);
	if (path.startsWith(setup.home + '/')) return '~' + path.slice(setup.home.length);
	return path;
}

export function labFiles(setup: Setup): LabFile[] {
	const settings: LabFile[] = levels.map((level) => ({
		key: `settings:${level}`,
		group: 'settings',
		name: levelFile[level],
		language: 'json',
		level,
		text: setup.settings[level] ?? ''
	}));
	const inRepo = (p: string) => p.startsWith(setup.cwd + '/');
	const memory: LabFile[] = Object.keys(setup.memory)
		.sort(
			(a, b) =>
				Number(inRepo(a)) - Number(inRepo(b)) ||
				depth(owner(a)) - depth(owner(b)) ||
				Number(a.includes('/.claude/')) - Number(b.includes('/.claude/')) ||
				a.localeCompare(b)
		)
		.map((path) => ({
			key: `memory:${path}`,
			group: 'memory',
			name: shortPath(setup, path),
			language: 'markdown',
			text: setup.memory[path]
		}));
	const other: LabFile[] = Object.keys(setup.files ?? {})
		.sort()
		.map((path) => ({
			key: `file:${path}`,
			group: 'other',
			name: shortPath(setup, path),
			language: languageOf(path),
			text: setup.files![path]
		}));
	return [...settings, ...memory, ...other];
}

const depth = (p: string) => p.split('/').length;
/** The folder a file belongs to: `.claude/` files (CLAUDE.md, rules) count as their project's. */
const owner = (p: string) =>
	p.includes('/.claude/') ? p.replace(/\/\.claude\/.*$/, '') : p.replace(/\/[^/]*$/, '');

/** Write a file's new text into the setup. An empty settings file means no file at that level. */
export function writeFile(setup: Setup, key: FileKey, text: string): void {
	if (key.startsWith('settings:')) setup.settings[key.slice(9) as Source] = text;
	else if (key.startsWith('file:')) setup.files = { ...setup.files, [key.slice(5)]: text };
	else setup.memory[key.slice(7)] = text;
}
