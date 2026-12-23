// Pins what the module's text claims about loading CLAUDE.md files, through sim/memory.

import { describe, expect, it } from 'vitest';
import { loadMemory, type Touch } from '#lib/sim/memory/load.ts';
import { starterVfs } from '#lib/starter/files.ts';
import { calls, home, ownFiles, repo, task } from './examples.ts';
import { sessionVfs } from './session.ts';

const vfs = sessionVfs(starterVfs(repo));
const run = (cwd: string, touched: Touch[] = []) => loadMemory(vfs, { cwd, home }, { touched });
const at = (r: ReturnType<typeof run>) =>
	r.loaded.map((f) => [f.path.replace(`${home}/`, '~/'), f.trigger?.path ?? 'launch', f.kind]);
const [fares, bookings, pets, migrationsMd] = calls;

describe('memory/claude-md', () => {
	it('the starter repo has the two CLAUDE.md files the lesson shows', () => {
		expect(vfs.has(`${repo}/CLAUDE.md`)).toBe(true);
		expect(vfs.has(`${repo}/migrations/CLAUDE.md`)).toBe(true);
		for (const path of Object.keys(ownFiles)) expect(vfs.get(path)).toBe(ownFiles[path]);
	});

	it('start in sleeper/: user, project, local at launch, broadest first', () => {
		expect(at(run(repo))).toEqual([
			['~/.claude/CLAUDE.md', 'launch', 'user'],
			['~/sleeper/CLAUDE.md', 'launch', 'project'],
			['~/sleeper/CLAUDE.local.md', 'launch', 'local']
		]);
	});

	it('the HTML comment in CLAUDE.md never reaches Claude', () => {
		const project = run(repo).loaded.find((f) => f.path === `${repo}/CLAUDE.md`)!;
		expect(vfs.get(`${repo}/CLAUDE.md`)).toContain('<!--');
		expect(project.text).not.toContain('<!--');
		expect(project.text).toContain('integer cents');
	});

	it('reading src/fares.ts loads nothing new; a file in migrations/ loads its CLAUDE.md', () => {
		expect(run(repo, [fares]).loaded).toHaveLength(3);
		expect(at(run(repo, [fares, bookings])).at(-1)).toEqual([
			'~/sleeper/migrations/CLAUDE.md',
			bookings.path,
			'project'
		]);
	});

	it('writing a new file there loads it too, and it loads only once', () => {
		expect(at(run(repo, [pets])).at(-1)?.[1]).toBe(pets.path);
		expect(run(repo, [bookings, pets]).loaded).toHaveLength(4);
	});

	it('terminal task: the prompt reads a file in migrations/', () => {
		expect(task.prompt).toContain('migrations/002_bookings.sql');
		expect(vfs.get(bookings.path)).toContain('CREATE TABLE bookings');
	});

	it('try 1: start in migrations/: both CLAUDE.md files at launch, the closer one after the other', () => {
		expect(at(run(`${repo}/migrations`))).toEqual([
			['~/.claude/CLAUDE.md', 'launch', 'user'],
			['~/sleeper/CLAUDE.md', 'launch', 'project'],
			['~/sleeper/CLAUDE.local.md', 'launch', 'local'],
			['~/sleeper/migrations/CLAUDE.md', 'launch', 'project']
		]);
	});

	it('try 2: reading migrations/CLAUDE.md itself does not load it as instructions', () => {
		expect(run(repo, [migrationsMd]).loaded).toHaveLength(3);
	});

	it('try 3: a teammate who clones the repo gets the two project files, not yours', () => {
		const shared = run(repo, [bookings])
			.loaded.filter((f) => f.kind === 'project')
			.map((f) => f.path);
		expect(shared).toEqual([`${repo}/CLAUDE.md`, `${repo}/migrations/CLAUDE.md`]);
		for (const own of Object.keys(ownFiles)) expect(shared).not.toContain(own);
	});
});
