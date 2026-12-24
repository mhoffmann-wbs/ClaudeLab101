// Every case is a row or a sentence from the docs (claude-directory#file-reference,
// settings#keep-personal-settings-out-of-a-repository, memory#choose-where-to-put-claude-md-files,
// permissions#when-your-local-settings-file-needs-trust) or from git's pattern format
// (git-scm.com/docs/gitignore#_pattern_format).

import { describe, expect, it } from 'vitest';
import { classify, ignoredBy, LOCAL_EXCLUDE, share, writeLocalSettings } from './share.ts';

describe('what to commit (claude-directory#file-reference)', () => {
	it('the Commit column: ✓ for the team files, none for settings.local.json', () => {
		const commit = [
			'CLAUDE.md',
			'.claude/CLAUDE.md',
			'.claude/rules/fares.md',
			'.claude/settings.json',
			'.mcp.json',
			'.worktreeinclude',
			'.claude/skills/quote/SKILL.md',
			'.claude/commands/deploy.md',
			'.claude/output-styles/timetable.md',
			'.claude/agents/fare-reviewer.md',
			'.claude/workflows/sweep.js',
			'.claude/agent-memory/fare-reviewer/MEMORY.md'
		];
		for (const p of commit) expect(classify(p), p).toMatchObject({ place: 'repo', share: true });
		expect(classify('.claude/settings.local.json')).toMatchObject({ share: false });
	});

	it('CLAUDE.local.md: your private preferences, add it to .gitignore (claude-directory#what’s-not-shown)', () => {
		expect(classify('CLAUDE.local.md')).toMatchObject({ kind: 'localMd', share: false });
	});

	it('global files sit in your home directory, never in the repository', () => {
		for (const p of [
			'~/.claude.json',
			'~/.claude/CLAUDE.md',
			'~/.claude/settings.json',
			'~/.claude/skills/standup/SKILL.md',
			'~/.claude/projects/sleeper/memory/MEMORY.md'
		])
			expect(classify(p)).toMatchObject({ place: 'home', share: false });
	});
});

describe('git ignore rules (gitignore#_pattern_format)', () => {
	it('a pattern without a slash matches at any depth; with one, from the root', () => {
		expect(ignoredBy('a/b/CLAUDE.local.md', 'CLAUDE.local.md')).toBeDefined();
		expect(ignoredBy('src/.claude/settings.json', '.claude/settings.json')).toBeUndefined();
		expect(ignoredBy('.claude/settings.json', '/.claude/settings.json')).toBeDefined();
	});

	it('a trailing slash matches only a folder, and everything under it', () => {
		expect(ignoredBy('.claude/skills/quote/SKILL.md', '.claude/')).toMatchObject({
			line: 1,
			dir: '.claude'
		});
		expect(ignoredBy('data', 'data/')).toBeUndefined();
	});

	it('a file below an excluded folder can’t be re-included; below folder/* it can', () => {
		expect(ignoredBy('.claude/settings.json', '.claude/\n!.claude/settings.json')).toMatchObject({
			pattern: '.claude/'
		});
		expect(ignoredBy('.claude/settings.json', '.claude/*\n!.claude/settings.json')).toBeUndefined();
		expect(ignoredBy('.claude/agents/x.md', '.claude/*\n!.claude/settings.json')).toMatchObject({
			dir: '.claude/agents'
		});
	});

	it('the last matching line wins, and .gitignore outranks the excludes file', () => {
		expect(ignoredBy('CLAUDE.local.md', '*.md\n!CLAUDE.local.md')).toBeUndefined();
		expect(ignoredBy('CLAUDE.local.md', '!CLAUDE.local.md', 'CLAUDE.local.md')).toBeUndefined();
		expect(ignoredBy('.claude/settings.local.json', '', LOCAL_EXCLUDE)).toMatchObject({
			file: 'excludes',
			pattern: LOCAL_EXCLUDE
		});
	});

	it('comments and blank lines match nothing', () => {
		expect(ignoredBy('CLAUDE.md', '# CLAUDE.md\n\n')).toBeUndefined();
	});
});

describe('the local settings file (settings#keep-personal-settings-out-of-a-repository)', () => {
	it('Claude Code’s first write adds **/.claude/settings.local.json to your global excludes', () => {
		expect(writeLocalSettings('node_modules/\n', '')).toBe(`${LOCAL_EXCLUDE}\n`);
		expect(writeLocalSettings('', '.DS_Store')).toBe(`.DS_Store\n${LOCAL_EXCLUDE}\n`);
	});

	it('…but not when the repository already ignores it', () => {
		expect(writeLocalSettings('.claude/settings.local.json\n', '')).toBe('');
	});
});

describe('share', () => {
	const files = [
		'CLAUDE.md',
		'CLAUDE.local.md',
		'.claude/settings.json',
		'.claude/settings.local.json',
		'.mcp.json',
		'.claude/skills/quote/SKILL.md',
		'.claude/agents/fare-reviewer.md',
		'~/.claude.json'
	];

	it('a hand-made local file and CLAUDE.local.md go into the commit unless you ignore them', () => {
		const r = share({ files, gitignore: '', excludes: '' });
		const by = (p: string) => r.find((f) => f.path === p)!;
		expect(by('CLAUDE.local.md')).toMatchObject({
			committed: true,
			problem: 'personalCommitted',
			effect: 'yourInstructions'
		});
		// Tracked, it counts as repository-supplied: allow rules wait for trust
		// (permissions#when-your-local-settings-file-needs-trust).
		expect(by('.claude/settings.local.json')).toMatchObject({
			committed: true,
			problem: 'personalCommitted',
			effect: 'yourSettings'
		});
		expect(by('.mcp.json').effect).toBe('asksFirst');
		expect(by('.claude/skills/quote/SKILL.md').name).toBe('/quote');
		expect(by('.claude/agents/fare-reviewer.md').name).toBe('fare-reviewer');
		expect(by('~/.claude.json')).toMatchObject({ place: 'home', committed: false });
	});

	it('ignoring .claude/ keeps the team’s settings, skills and agents out too', () => {
		const r = share({ files, gitignore: '.claude/\n', excludes: '' });
		const team = r.filter((f) => f.problem === 'teamIgnored').map((f) => f.path);
		expect(team).toEqual([
			'.claude/settings.json',
			'.claude/skills/quote/SKILL.md',
			'.claude/agents/fare-reviewer.md'
		]);
	});
});
