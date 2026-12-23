// A virtual file tree: absolute POSIX path → file text. The simulators read the repo, `~/.claude/` and
// the managed folders from it instead of a disk. Directories exist implicitly (any path with a file
// under it). Symlinks and permissions aren't modelled.

import { resolvePath } from './permissions/paths.ts';

export type Vfs = ReadonlyMap<string, string>;

/** A tree from `{ 'relative/or/absolute/path': text }`, relative paths resolved against `root`. */
export function makeVfs(root: string, files: Record<string, string>): Map<string, string> {
	return new Map(Object.entries(files).map(([path, text]) => [resolvePath(root, path), text]));
}

/** Every file at or below `dir`, sorted by path. */
export function filesUnder(vfs: Vfs, dir: string): string[] {
	const prefix = dir === '/' ? '/' : dir + '/';
	return [...vfs.keys()].filter((p) => p.startsWith(prefix)).sort();
}

/** The directory part of a path. */
export function dirOf(path: string): string {
	const i = path.lastIndexOf('/');
	return i <= 0 ? '/' : path.slice(0, i);
}

/** `dir` and the directories above it, top-down, without the filesystem root. */
export function ancestors(dir: string): string[] {
	const parts = dir.split('/').filter(Boolean);
	return parts.map((_, i) => '/' + parts.slice(0, i + 1).join('/'));
}
