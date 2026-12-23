// Zips the Night Train starter repo (starter/sleeper/) into static/downloads/sleeper.zip as a git
// repo with one commit, so `git status`, `git commit` and friends work right after unpacking.
// Files the starter's .gitignore lists (.env) are in the zip but not in the commit, as in a real
// checkout. Runs before `dev` and `build`; needs `git` and `zip`.

import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = join(root, 'starter', 'sleeper');
const outDir = join(root, 'static', 'downloads');
const out = join(outDir, 'sleeper.zip');

const tmp = mkdtempSync(join(tmpdir(), 'sleeper-'));
try {
	const repo = join(tmp, 'sleeper');
	cpSync(source, repo, {
		recursive: true,
		filter: (src) => !/[/\\](node_modules|data)([/\\]|$)/.test(src.slice(source.length))
	});

	const date = '2026-12-01T09:00:00Z';
	const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
	const git = (...args) =>
		execFileSync(
			'git',
			[
				'-c',
				'user.name=Night Train',
				'-c',
				'user.email=dev@nighttrain.example',
				'-c',
				'commit.gpgsign=false',
				...args
			],
			{ cwd: repo, env, stdio: 'pipe' }
		);
	git('init', '-q', '--template=', '-b', 'main');
	git('add', '-A');
	git('commit', '-q', '-m', 'sleeper 0.4: routes, cabins, fares, seat maps');

	mkdirSync(outDir, { recursive: true });
	rmSync(out, { force: true });
	execFileSync('zip', ['-q', '-r', '-X', out, 'sleeper'], { cwd: tmp });
	console.log(`starter → ${out.slice(root.length + 1)}`);
} finally {
	rmSync(tmp, { recursive: true, force: true });
}
