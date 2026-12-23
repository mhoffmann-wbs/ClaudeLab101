// sim/memory against the docs' own examples (memory.md, anchors in each test name).

import { describe, expect, it } from 'vitest';
import { makeVfs } from '../vfs.ts';
import { expandBraces, importsOf, loadMemory, rulePathMatches, stripComments } from './load.ts';
import type { MemoryOptions, Touch } from './load.ts';

const home = '/home/you';
const run = (files: Record<string, string>, cwd: string, options: MemoryOptions = {}) =>
	loadMemory(makeVfs('/', files), { cwd, home }, options);
const paths = (r: ReturnType<typeof run>) => r.loaded.map((f) => f.path);
const read = (path: string): Touch => ({ tool: 'Read', path });

describe('how CLAUDE.md files load (#how-claude-md-files-load)', () => {
	const shop = {
		'/home/you/shop/CLAUDE.md': 'Repository-wide',
		'/home/you/shop/api/CLAUDE.md': 'API',
		'/home/you/shop/api/CLAUDE.local.md': 'Mine',
		'/home/you/shop/api/tests/CLAUDE.md': 'Tests',
		'/home/you/shop/api/tests/orders.test.ts': ''
	};

	it('the shop/api example: three files at launch, top-down, local last', () => {
		const r = run(shop, '/home/you/shop/api');
		expect(paths(r)).toEqual([
			'/home/you/shop/CLAUDE.md',
			'/home/you/shop/api/CLAUDE.md',
			'/home/you/shop/api/CLAUDE.local.md'
		]);
		expect(r.loaded.every((f) => f.trigger === undefined)).toBe(true);
	});

	it('tests/CLAUDE.md loads once Claude reads another file in tests/', () => {
		const touch = read('/home/you/shop/api/tests/orders.test.ts');
		const r = run(shop, '/home/you/shop/api', { touched: [touch] });
		expect(r.loaded.at(-1)).toMatchObject({
			path: '/home/you/shop/api/tests/CLAUDE.md',
			trigger: touch
		});
		// Reading the CLAUDE.md itself isn't "another file".
		const self = run(shop, '/home/you/shop/api', {
			touched: [read('/home/you/shop/api/tests/CLAUDE.md')]
		});
		expect(paths(self)).not.toContain('/home/you/shop/api/tests/CLAUDE.md');
	});

	it('the filesystem root is skipped', () => {
		expect(paths(run({ '/CLAUDE.md': 'root', '/app/CLAUDE.md': 'app' }, '/app'))).toEqual([
			'/app/CLAUDE.md'
		]);
	});

	it('scopes load broadest first: managed, user, project, local (#choose-where-to-put-claude-md-files)', () => {
		const r = run(
			{
				'/etc/claude-code/CLAUDE.md': 'org',
				'/home/you/.claude/CLAUDE.md': 'me',
				'/home/you/sleeper/.claude/CLAUDE.md': 'team',
				'/home/you/sleeper/CLAUDE.local.md': 'mine'
			},
			'/home/you/sleeper'
		);
		expect(r.loaded.map((f) => f.kind)).toEqual(['managed', 'user', 'project', 'local']);
	});

	it('block-level HTML comments are stripped, not inside code blocks', () => {
		const text = 'Keep\n<!-- maintainer notes -->\nAlso keep\n```html\n<!-- shown -->\n```\n';
		expect(stripComments(text)).toBe('Keep\nAlso keep\n```html\n<!-- shown -->\n```\n');
	});
});

describe('imports (#import-additional-files)', () => {
	it("the docs' example line: README, package.json and a nested guide", () => {
		const md =
			'See @README.md for project overview and @package.json for available npm commands for this project.\n\n# Additional Instructions\n- git workflow @docs/git-instructions.md';
		expect(importsOf(md)).toEqual(['README.md', 'package.json', 'docs/git-instructions.md']);
	});

	it("code spans and fences stay literal, quotes don't import, `\\ ` is a space", () => {
		expect(importsOf('Mention `@README.md` only')).toEqual([]);
		expect(importsOf('```\n@README.md\n```\n')).toEqual([]);
		expect(importsOf('"@README.md"')).toEqual([]);
		expect(importsOf('- API conventions @Design\\ Docs/api-conventions.md')).toEqual([
			'Design Docs/api-conventions.md'
		]);
		expect(importsOf('mail dev@nighttrain.example')).toEqual([]);
	});

	it('paths resolve against the importing file; the import follows it', () => {
		const r = run(
			{
				'/home/you/sleeper/CLAUDE.md': 'See @docs/fares.md',
				'/home/you/sleeper/docs/fares.md': 'Fares: see @tariff.md',
				'/home/you/sleeper/docs/tariff.md': 'Tariff'
			},
			'/home/you/sleeper'
		);
		expect(r.loaded.map((f) => [f.path, f.depth])).toEqual([
			['/home/you/sleeper/CLAUDE.md', 0],
			['/home/you/sleeper/docs/fares.md', 1],
			['/home/you/sleeper/docs/tariff.md', 2]
		]);
	});

	it('at most four hops', () => {
		const files: Record<string, string> = { '/r/CLAUDE.md': '@1.md' };
		for (let i = 1; i <= 5; i++) files[`/r/${i}.md`] = `@${i + 1}.md`;
		const r = run(files, '/r');
		expect(paths(r)).toEqual(['/r/CLAUDE.md', '/r/1.md', '/r/2.md', '/r/3.md', '/r/4.md']);
		expect(r.skipped).toEqual([
			{ path: '/r/5.md', reason: 'importTooDeep', importedBy: '/r/4.md' }
		]);
	});

	it("an external import in a project file waits for approval; a user file's does not", () => {
		const files = {
			'/home/you/sleeper/CLAUDE.md':
				'# Individual Preferences\n- @~/.claude/my-project-instructions.md',
			'/home/you/.claude/my-project-instructions.md': 'mine'
		};
		const r = run(files, '/home/you/sleeper');
		expect(r.skipped).toMatchObject([
			{ path: '/home/you/.claude/my-project-instructions.md', reason: 'externalImport' }
		]);
		expect(paths(run(files, '/home/you/sleeper', { externalImportsApproved: true }))).toContain(
			'/home/you/.claude/my-project-instructions.md'
		);
		const user = run(
			{ '/home/you/.claude/CLAUDE.md': '@~/notes/style.md', '/home/you/notes/style.md': 'style' },
			'/home/you/sleeper'
		);
		expect(paths(user)).toEqual(['/home/you/.claude/CLAUDE.md', '/home/you/notes/style.md']);
	});

	it('a missing import is reported, a cycle loads each file once', () => {
		const r = run({ '/r/CLAUDE.md': '@a.md @nope.md', '/r/a.md': '@CLAUDE.md' }, '/r');
		expect(paths(r)).toEqual(['/r/CLAUDE.md', '/r/a.md']);
		expect(r.skipped).toEqual([
			{ path: '/r/nope.md', reason: 'importMissing', importedBy: '/r/CLAUDE.md' }
		]);
	});
});

describe('.claude/rules (#organize-rules-with-claude/rules/)', () => {
	const repo = '/home/you/sleeper';
	const api = '---\npaths:\n  - "src/api/**/*.ts"\n---\n\n# API Development Rules\n';

	it('rules without paths load at launch (recursively), user rules first; frontmatter is removed', () => {
		const r = run(
			{
				[`${repo}/.claude/CLAUDE.md`]: 'main',
				[`${repo}/.claude/rules/testing.md`]: 'tests',
				[`${repo}/.claude/rules/backend/db.md`]: 'db',
				[`${repo}/.claude/rules/api.md`]: api,
				'/home/you/.claude/rules/preferences.md': 'prefs'
			},
			repo
		);
		expect(paths(r)).toEqual([
			'/home/you/.claude/rules/preferences.md',
			`${repo}/.claude/CLAUDE.md`,
			`${repo}/.claude/rules/backend/db.md`,
			`${repo}/.claude/rules/testing.md`
		]);
	});

	it('a path-scoped rule loads on Read/Write/Edit of a matching file, without its frontmatter', () => {
		const files = { [`${repo}/.claude/rules/api.md`]: api };
		const miss = run(files, repo, { touched: [{ tool: 'Edit', path: `${repo}/src/fares.ts` }] });
		expect(paths(miss)).toEqual([]);
		const hit = run(files, repo, {
			touched: [{ tool: 'Edit', path: `${repo}/src/api/bookings.ts` }]
		});
		expect(hit.loaded).toMatchObject([{ path: `${repo}/.claude/rules/api.md`, kind: 'rule' }]);
		expect(hit.loaded[0].text).toBe('\n# API Development Rules\n');
	});

	it('the pattern table (#path-specific-rules)', () => {
		expect(rulePathMatches('**/*.ts', 'src/a/b.ts')).toBe(true);
		expect(rulePathMatches('src/**/*', 'src/a/b.ts')).toBe(true);
		expect(rulePathMatches('src/**/*', 'lib/b.ts')).toBe(false);
		expect(rulePathMatches('*.md', 'docs/deep/x.md')).toBe(true);
		expect(rulePathMatches('/*.md', 'README.md')).toBe(true);
		expect(rulePathMatches('/*.md', 'docs/x.md')).toBe(false);
		expect(rulePathMatches('src/components/*.tsx', 'src/components/Seat.tsx')).toBe(true);
		expect(rulePathMatches('src/components/*.tsx', 'src/components/map/Seat.tsx')).toBe(false);
	});

	it('brace expansion: each group multiplies', () => {
		expect(expandBraces('src/**/*.{ts,tsx}')).toEqual(['src/**/*.ts', 'src/**/*.tsx']);
		expect(expandBraces('{a,b}/{c,d}/*.{ts,tsx}')).toHaveLength(8);
	});

	it('paths also as a comma-separated string; user rules match from the working directory', () => {
		const r = run(
			{
				'/home/you/.claude/rules/sql.md':
					'---\npaths: "migrations/*.sql, scripts/migrate.ts"\n---\nSQL'
			},
			repo,
			{ touched: [read(`${repo}/migrations/003_couchette.sql`)] }
		);
		expect(r.loaded).toMatchObject([{ kind: 'userRule', text: 'SQL' }]);
	});
});

describe('claudeMdExcludes (#exclude-specific-claude-md-files)', () => {
	it("the docs' two patterns; the managed file can't be excluded", () => {
		const r = loadMemory(
			makeVfs('/', {
				'/etc/claude-code/CLAUDE.md': 'org',
				'/home/user/monorepo/CLAUDE.md': 'top',
				'/home/user/monorepo/other-team/.claude/rules/style.md': 'theirs',
				'/home/user/monorepo/other-team/CLAUDE.md': 'theirs too'
			}),
			{ cwd: '/home/user/monorepo/other-team', home: '/home/user' },
			{
				excludes: [
					'**/monorepo/CLAUDE.md',
					'/home/user/monorepo/other-team/.claude/rules/**',
					'/etc/claude-code/CLAUDE.md'
				]
			}
		);
		expect(r.loaded.map((f) => f.path)).toEqual([
			'/etc/claude-code/CLAUDE.md',
			'/home/user/monorepo/other-team/CLAUDE.md'
		]);
		expect(r.skipped.map((s) => s.reason)).toEqual(['excluded', 'excluded']);
	});
});

describe('AGENTS.md (#agents-md)', () => {
	const repo = '/home/you/sleeper';

	it("the table: AGENTS.md alone loads; next to a CLAUDE.md it doesn't; imported it does", () => {
		expect(paths(run({ [`${repo}/AGENTS.md`]: 'a' }, repo))).toEqual([`${repo}/AGENTS.md`]);
		const both = run({ [`${repo}/AGENTS.md`]: 'a', [`${repo}/CLAUDE.md`]: 'c' }, repo);
		expect(paths(both)).toEqual([`${repo}/CLAUDE.md`]);
		expect(both.skipped).toEqual([{ path: `${repo}/AGENTS.md`, reason: 'agentsShadowed' }]);
		const imported = run({ [`${repo}/AGENTS.md`]: 'a', [`${repo}/CLAUDE.md`]: '@AGENTS.md' }, repo);
		expect(imported.loaded.map((f) => f.kind)).toEqual(['project', 'import']);
		expect(imported.skipped).toEqual([]);
	});

	it('CLAUDE.local.md counts; ~/.claude/CLAUDE.md and rules do not', () => {
		expect(
			paths(run({ [`${repo}/AGENTS.md`]: 'a', [`${repo}/CLAUDE.local.md`]: 'l' }, repo))
		).toEqual([`${repo}/CLAUDE.local.md`]);
		expect(
			paths(
				run(
					{
						[`${repo}/AGENTS.md`]: 'a',
						'/home/you/.claude/CLAUDE.md': 'me',
						[`${repo}/.claude/rules/x.md`]: 'x'
					},
					repo
				)
			)
		).toEqual(['/home/you/.claude/CLAUDE.md', `${repo}/.claude/rules/x.md`, `${repo}/AGENTS.md`]);
	});

	it('claude-md-and-agents-md: CLAUDE files first, AGENTS.md after them; claude-md: none', () => {
		const files = {
			[`${repo}/AGENTS.md`]: 'a',
			[`${repo}/CLAUDE.md`]: 'c',
			[`${repo}/CLAUDE.local.md`]: 'l'
		};
		expect(paths(run(files, repo, { instructionFiles: 'claude-md-and-agents-md' }))).toEqual([
			`${repo}/CLAUDE.md`,
			`${repo}/CLAUDE.local.md`,
			`${repo}/AGENTS.md`
		]);
		expect(
			paths(run({ [`${repo}/AGENTS.md`]: 'a' }, repo, { instructionFiles: 'claude-md' }))
		).toEqual([]);
	});

	it('managed-only: only the managed file at launch, subdirectories still on demand', () => {
		const r = run(
			{
				'/etc/claude-code/CLAUDE.md': 'org',
				'/home/you/.claude/CLAUDE.md': 'me',
				[`${repo}/CLAUDE.md`]: 'c',
				[`${repo}/src/CLAUDE.md`]: 's'
			},
			repo,
			{ instructionFiles: 'managed-only', touched: [read(`${repo}/src/fares.ts`)] }
		);
		expect(paths(r)).toEqual(['/etc/claude-code/CLAUDE.md', `${repo}/src/CLAUDE.md`]);
	});

	it("a subdirectory's AGENTS.md loads on Read when it has no CLAUDE file", () => {
		const files = { [`${repo}/AGENTS.md`]: 'a', [`${repo}/src/AGENTS.md`]: 's' };
		const viaRead = run(files, repo, { touched: [read(`${repo}/src/fares.ts`)] });
		expect(paths(viaRead)).toEqual([`${repo}/AGENTS.md`, `${repo}/src/AGENTS.md`]);
		const viaEdit = run(files, repo, { touched: [{ tool: 'Edit', path: `${repo}/src/fares.ts` }] });
		expect(paths(viaEdit)).toEqual([`${repo}/AGENTS.md`]);
	});
});
