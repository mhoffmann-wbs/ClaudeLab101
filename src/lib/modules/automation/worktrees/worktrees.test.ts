// Pins what automation/worktrees claims, through sim/worktrees (play.ts), and the starter facts the
// terminal task relies on.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitignore, include, ownCommand, terminalPrompt, worktreeName } from './examples.ts';
import { play, type Inputs } from './play.ts';

const start: Inputs = {
	name: worktreeName,
	baseRef: 'fresh',
	remote: true,
	include,
	command: ownCommand,
	exit: { interactive: true, named: false, changed: true, commits: false }
};
const fates = (i: Inputs) => Object.fromEntries(play(i).files.map((f) => [f.path, f.fate]));
const checks = (i: Inputs) =>
	Object.fromEntries(
		play(i).calls.map((c) => [
			c.id,
			c.check.result === 'blocked'
				? c.check.reason
				: c.check.result === 'passes' && c.check.reachesMain
					? 'reachesMain'
					: c.check.result
		])
	);
const own = (command: string) => play({ ...start, command }).own;

describe('automation/worktrees', () => {
	it('as set up: the folder, the branch, and a base without your unpushed commit or your edit', () => {
		const r = play(start);
		expect(r.started).toMatchObject({
			dir: '.claude/worktrees/seatmap-fix',
			branch: 'worktree-seatmap-fix',
			base: { from: 'remote', ref: 'origin/main' }
		});
		expect([r.hasUnpushed, r.hasUncommitted]).toEqual([false, false]);
	});

	it('"head" brings the unpushed commit; no remote falls back to HEAD', () => {
		expect(play({ ...start, baseRef: 'head' }).hasUnpushed).toBe(true);
		expect(play({ ...start, remote: false }).started.base).toEqual({
			from: 'head',
			fallback: true
		});
	});

	it('as set up: .env is copied, the database is missing, tracked files are checked out', () => {
		expect(fates(start)).toEqual({
			'src/seatmap.ts': 'checkedOut',
			'.env.example': 'checkedOut',
			'.env': 'copied',
			'data/sleeper.db': 'missing'
		});
	});

	it('try 1: data/sleeper.db copies the database, **/sleeper.db doesn’t reach into data/', () => {
		expect(fates({ ...start, include: '.env\ndata/sleeper.db\n' })['data/sleeper.db']).toBe(
			'copied'
		);
		expect(fates({ ...start, include: '.env\n**/sleeper.db\n' })['data/sleeper.db']).toBe(
			'notReached'
		);
	});

	it('try 2: .env.example is tracked, so it is checked out, not copied', () => {
		expect(fates({ ...start, include: '.env\n.env.example\n' })['.env.example']).toBe('checkedOut');
	});

	it('Claude’s calls: reads unchecked, edits and commands in the worktree pass, the rest as the text says', () => {
		expect(checks(start)).toEqual({
			read: 'notChecked',
			edit: 'passes',
			test: 'passes',
			editMain: 'editInMain',
			stash: 'gitRedirect',
			copy: 'reachesMain'
		});
		expect(play(start).own).toMatchObject({ result: 'blocked', reason: 'gitRedirect' });
	});

	it('try 3: git -C and GIT_DIR are refused, the echo redirect reaches the main checkout', () => {
		expect(own('git -C ../../.. commit -am wip')).toMatchObject({ reason: 'gitRedirect' });
		expect(own('GIT_DIR=../../../.git git log')).toMatchObject({ reason: 'gitRedirect' });
		expect(own('echo wip >> ../../../NOTES.md')).toEqual({
			result: 'passes',
			reachesMain: '/home/you/sleeper/NOTES.md'
		});
	});

	it('exit as set up: a prompt, because Claude’s edit is work', () => {
		expect(play(start).exit).toMatchObject({ outcome: 'prompt', why: 'work', lost: ['.env'] });
		expect(
			play({ ...start, exit: { ...start.exit, changed: false, commits: true } }).exit.outcome
		).toBe('prompt');
	});

	it('try 4: no change → removed without asking, .env with it; named → a prompt; -p → kept', () => {
		const clean = { ...start.exit, changed: false };
		expect(play({ ...start, exit: clean }).exit).toMatchObject({
			outcome: 'removed',
			lost: ['.env']
		});
		expect(play({ ...start, exit: { ...clean, named: true } }).exit.outcome).toBe('prompt');
		expect(play({ ...start, exit: { ...clean, interactive: false } }).exit).toMatchObject({
			outcome: 'kept',
			locked: true
		});
	});
});

describe('automation/worktrees starter and terminal task', () => {
	const starter = resolve(import.meta.dirname, '../../../../../starter/sleeper');

	it('examples.ts uses the starter’s .gitignore, which ignores .env but not .claude/worktrees/', () => {
		const real = readFileSync(`${starter}/.gitignore`, 'utf8');
		expect(real).toBe(gitignore);
		expect(real).not.toMatch(/worktrees/);
	});

	it('the starter has a .env, and zip_starter.mjs makes a repository without a remote', () => {
		expect(() => readFileSync(`${starter}/.env`, 'utf8')).not.toThrow();
		const zip = readFileSync(resolve(starter, '../../scripts/zip_starter.mjs'), 'utf8');
		expect(zip).toContain("git('init'");
		expect(zip).not.toMatch(/remote/);
	});

	it('the content uses the prompt and start examples.ts names', () => {
		for (const lang of ['en', 'de']) {
			const text = readFileSync(`${import.meta.dirname}/content.${lang}.md`, 'utf8');
			expect(text).toContain('prompt={terminalPrompt}');
			expect(text).toContain(
				'start="echo .env > .worktreeinclude && claude -w seatmap-fix --permission-mode default"'
			);
		}
		expect(terminalPrompt).toContain('../../../src/seatmap.ts');
	});
});
