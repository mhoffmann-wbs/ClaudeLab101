// Pins what the module's text claims about imports and rules, through sim/memory.

import { describe, expect, it } from 'vitest';
import { loadMemory, type Touch } from '#lib/sim/memory/load.ts';
import { starterFiles, starterVfs } from '#lib/starter/files.ts';
import { calls, editable, home, notes, repo, task } from './examples.ts';
import { sessionVfs } from './session.ts';

const run = (
	touched: Touch[] = [],
	edits: Record<string, string> = editable,
	externalImportsApproved = false
) =>
	loadMemory(
		sessionVfs(starterVfs(repo), edits),
		{ cwd: repo, home },
		{ touched, externalImportsApproved }
	);
const rel = (p: string) => p.replace(`${repo}/`, '').replace(`${home}/`, '~/');
const at = (r: ReturnType<typeof run>) =>
	r.loaded.map((f) => [rel(f.path), f.trigger ? rel(f.trigger.path) : 'launch', f.kind]);
const [routes, fares, tariff, faresTest] = calls;
const edit = (file: string, from: string, to: string) => {
	expect(editable[file]).toContain(from);
	return { ...editable, [file]: editable[file].replace(from, to) };
};

describe('memory/imports-rules', () => {
	it('the starter repo has the two rules; its CLAUDE.md imports nothing', () => {
		expect(editable['.claude/rules/fares.md']).toBe(starterFiles['.claude/rules/fares.md']);
		expect(editable['.claude/rules/testing.md']).toBe(starterFiles['.claude/rules/testing.md']);
		expect(starterFiles['CLAUDE.md']).not.toMatch(/(^|\s)@/);
	});

	it('at launch: CLAUDE.md, its import, the rule without paths, your local file', () => {
		const r = run();
		expect(at(r)).toEqual([
			['CLAUDE.md', 'launch', 'project'],
			['README.md', 'launch', 'import'],
			['.claude/rules/testing.md', 'launch', 'rule'],
			['CLAUDE.local.md', 'launch', 'local']
		]);
		expect(r.loaded[1].importedBy).toBe(`${repo}/CLAUDE.md`);
	});

	it('the import from your home directory waits for your approval', () => {
		expect(run().skipped).toEqual([
			{ path: notes.path, reason: 'externalImport', importedBy: `${repo}/CLAUDE.local.md` }
		]);
		const approved = run([], editable, true);
		expect(at(approved).at(-1)).toEqual(['~/.claude/sleeper-notes.md', 'launch', 'import']);
		expect(approved.skipped).toEqual([]);
	});

	it('fares.md waits for a matching file: routes.ts loads nothing, fares.ts loads it once', () => {
		expect(run([routes]).loaded).toHaveLength(4);
		expect(at(run([routes, fares, tariff])).slice(4)).toEqual([
			['.claude/rules/fares.md', 'src/fares.ts', 'rule']
		]);
	});

	it('src/legacy/** and test/fares.test.ts match too; the frontmatter never reaches Claude', () => {
		for (const touch of [tariff, faresTest]) {
			const rule = run([touch]).loaded.at(-1)!;
			expect(rel(rule.path), touch.path).toBe('.claude/rules/fares.md');
			expect(rule.text).not.toContain('paths:');
			expect(rule.text).toContain('integer cents');
		}
	});

	it('terminal task: the starter repo loads testing.md at launch and fares.md after reading fares.ts', () => {
		const plain = (touched: Touch[]) =>
			loadMemory(starterVfs(repo), { cwd: repo, home }, { touched }).loaded.map((f) => rel(f.path));
		expect(plain([])).toEqual(['CLAUDE.md', '.claude/rules/testing.md']);
		expect(plain([fares])).toEqual([
			'CLAUDE.md',
			'.claude/rules/testing.md',
			'.claude/rules/fares.md'
		]);
		expect(task.prompt).toContain('src/fares.ts');
		expect(starterFiles['src/fares.ts']).toMatch(/sleeper: 21\b/);
	});

	it('imports go four hops deep', () => {
		const chain = {
			[`${repo}/CLAUDE.md`]: '@a.md',
			[`${repo}/a.md`]: '@b.md',
			[`${repo}/b.md`]: '@c.md',
			[`${repo}/c.md`]: '@d.md',
			[`${repo}/d.md`]: '@e.md',
			[`${repo}/e.md`]: 'too deep'
		};
		const r = loadMemory(new Map(Object.entries(chain)), { cwd: repo, home });
		expect(r.loaded.map((f) => f.depth)).toEqual([0, 1, 2, 3, 4]);
		expect(r.skipped).toEqual([
			{ path: `${repo}/e.md`, reason: 'importTooDeep', importedBy: `${repo}/d.md` }
		]);
	});

	it('your own ~/.claude/CLAUDE.md imports without asking; user rules load before project rules', () => {
		const vfs = new Map([
			...sessionVfs(starterVfs(repo), editable),
			[`${home}/.claude/CLAUDE.md`, '@~/.claude/sleeper-notes.md'],
			[`${home}/.claude/rules/style.md`, '- Short functions.']
		]);
		const r = loadMemory(vfs, { cwd: repo, home });
		const order = r.loaded.map((f) => rel(f.path));
		expect(order).toContain('~/.claude/sleeper-notes.md');
		expect(order.indexOf('~/.claude/rules/style.md')).toBeLessThan(
			order.indexOf('.claude/rules/testing.md')
		);
	});

	it('try 1: legacy/** is relative to the repo root, so tariff.cjs no longer loads the rule', () => {
		const edits = edit('.claude/rules/fares.md', "'src/legacy/**'", "'legacy/**'");
		expect(run([tariff], edits).loaded).toHaveLength(4);
		expect(run([fares], edits).loaded).toHaveLength(5);
	});

	it('try 2: an import in backticks is only text', () => {
		const edits = edit('CLAUDE.md', 'See @README.md', 'See `@README.md`');
		expect(at(run([], edits)).map(([p]) => p)).not.toContain('README.md');
	});

	it('try 3: without paths, fares.md loads at launch', () => {
		const text = editable['.claude/rules/fares.md'].replace(/^---[\s\S]*?---\n/, '');
		const edits = { ...editable, '.claude/rules/fares.md': text };
		expect(
			at(run([], edits))
				.filter(([, when]) => when === 'launch')
				.map(([p]) => p)
		).toContain('.claude/rules/fares.md');
	});
});
