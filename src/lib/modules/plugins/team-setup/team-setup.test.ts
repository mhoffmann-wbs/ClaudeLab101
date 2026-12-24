// Pins what plugins/team-setup claims, through sim/team (play.ts), and that examples.ts matches the
// starter repo.

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCAL_EXCLUDE } from '#lib/sim/team/share.ts';
import { files, gitignore, terminalPrompt, terminalStart, testBooking, tries } from './examples.ts';
import { initial, play, type Setup } from './play.ts';

const at = (s: Setup, path: string) => play(s).files.find((f) => f.path === path)!;
const committed = (s: Setup) =>
	play(s)
		.files.filter((f) => f.committed)
		.map((f) => f.path);
const problems = (s: Setup) =>
	play(s)
		.files.filter((f) => f.problem)
		.map((f) => [f.path, f.problem]);

describe('plugins/team-setup', () => {
	it('as set up: Claude Code’s write put the local file in your excludes; CLAUDE.local.md goes into the commit', () => {
		const r = play(initial);
		expect(r.excludes).toBe(`${LOCAL_EXCLUDE}\n`);
		expect(at(initial, '.claude/settings.local.json')).toMatchObject({
			committed: false,
			ignored: { file: 'excludes', line: 1, pattern: LOCAL_EXCLUDE }
		});
		expect(problems(initial)).toEqual([['CLAUDE.local.md', 'personalCommitted']]);
		expect(at(initial, 'CLAUDE.local.md').effect).toBe('yourInstructions');
		expect(committed(initial)).toEqual([
			'CLAUDE.md',
			'CLAUDE.local.md',
			'.claude/settings.json',
			'.claude/rules/fares.md',
			'.claude/skills/quote/SKILL.md',
			'.claude/agents/fare-reviewer.md',
			'.mcp.json'
		]);
	});

	it('in the teammate’s clone: instructions, team settings, /quote, fare-reviewer, .mcp.json asks', () => {
		expect(at(initial, 'CLAUDE.md').effect).toBe('instructions');
		expect(at(initial, '.claude/rules/fares.md').effect).toBe('instructions');
		expect(at(initial, '.claude/settings.json').effect).toBe('teamSettings');
		expect(at(initial, '.claude/skills/quote/SKILL.md')).toMatchObject({
			effect: 'command',
			name: '/quote'
		});
		expect(at(initial, '.claude/agents/fare-reviewer.md')).toMatchObject({
			effect: 'agent',
			name: 'fare-reviewer'
		});
		expect(at(initial, '.mcp.json').effect).toBe('asksFirst');
	});

	it('your home files never reach the clone, auto memory included', () => {
		const home = play(initial).files.filter((f) => f.place === 'home');
		expect(home.map((f) => f.path)).toEqual(files.filter((f) => f.startsWith('~/')));
		expect(home.every((f) => !f.committed && !f.problem)).toBe(true);
	});

	it('the fix: CLAUDE.local.md in .gitignore leaves no problem', () => {
		const s = { ...initial, gitignore: tries.localMd };
		expect(problems(s)).toEqual([]);
		expect(at(s, 'CLAUDE.local.md').ignored).toMatchObject({ file: '.gitignore', line: 4 });
	});

	it('try 1: made by hand, the local file goes in (ranks above the team file, waits for trust) until .gitignore lists it', () => {
		const hand = { gitignore: tries.localMd, wrote: false };
		expect(play(hand).excludes).toBe('');
		expect(at(hand, '.claude/settings.local.json')).toMatchObject({
			committed: true,
			problem: 'personalCommitted',
			effect: 'yourSettings'
		});
		const fixed = { gitignore: `${tries.localMd}.claude/settings.local.json\n`, wrote: false };
		expect(problems(fixed)).toEqual([]);
		// Already ignored, Claude Code's first write leaves your excludes alone.
		expect(play({ ...fixed, wrote: true }).excludes).toBe('');
	});

	it('try 2: .claude/ drops settings, rules, skill and agent; .claude/* with ! brings back only settings.json', () => {
		const whole = { ...initial, gitignore: tries.wholeFolder };
		expect(problems(whole).filter(([, p]) => p === 'teamIgnored')).toEqual([
			['.claude/settings.json', 'teamIgnored'],
			['.claude/rules/fares.md', 'teamIgnored'],
			['.claude/skills/quote/SKILL.md', 'teamIgnored'],
			['.claude/agents/fare-reviewer.md', 'teamIgnored']
		]);
		expect(committed(whole)).toEqual(['CLAUDE.md', 'CLAUDE.local.md', '.mcp.json']);
		const bang = { ...initial, gitignore: tries.folderStarBang };
		expect(at(bang, '.claude/settings.json')).toMatchObject({
			committed: false,
			ignored: { pattern: '.claude/', dir: '.claude' }
		});
		const star = { ...initial, gitignore: tries.folderStar };
		expect(at(star, '.claude/settings.json').committed).toBe(true);
		expect(at(star, '.claude/skills/quote/SKILL.md')).toMatchObject({
			committed: false,
			ignored: { pattern: '.claude/*', dir: '.claude/skills' }
		});
	});

	it('try 3: what your Claude saved in auto memory stays in your home directory', () => {
		expect(at(initial, '~/.claude/projects/sleeper/memory/MEMORY.md')).toMatchObject({
			place: 'home',
			committed: false
		});
		expect(at(initial, '.claude/rules/fares.md').committed).toBe(true);
	});
});

describe('plugins/team-setup starter and terminal task', () => {
	const root = resolve(import.meta.dirname, '../../../../../starter/sleeper');

	it('the .gitignore is the starter’s, and the repo files that aren’t created in the lesson exist', () => {
		expect(readFileSync(join(root, '.gitignore'), 'utf8')).toBe(gitignore);
		for (const f of [
			'CLAUDE.md',
			'.claude/rules/fares.md',
			'.claude/skills/quote/SKILL.md',
			'.claude/agents/fare-reviewer.md'
		])
			expect(existsSync(join(root, f)), f).toBe(true);
		expect(existsSync(join(root, 'CLAUDE.local.md'))).toBe(false);
	});

	it('the content runs the commands examples.ts names', () => {
		for (const lang of ['en', 'de']) {
			const text = readFileSync(`${import.meta.dirname}/content.${lang}.md`, 'utf8');
			expect(text).toContain(`start="${terminalStart}"`);
			expect(text).toContain('prompt={terminalPrompt}');
		}
		expect(terminalStart).toContain(testBooking);
		expect(terminalPrompt).toContain('git check-ignore -v');
	});
});
