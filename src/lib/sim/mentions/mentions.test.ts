// Pinned to common-workflows#reference-files-and-directories (CW), env-vars (EV),
// settings-reference#variables-claude-code-ignores-in-env (SR) and tools-reference#read-tool-behavior
// (TR). Change a case only when the docs change.

import { describe, expect, it } from 'vitest';
import { loadMemory } from '../memory/load.ts';
import { rulesOf } from '../permissions/rules.ts';
import type { Env } from '../permissions/types.ts';
import { makeVfs } from '../vfs.ts';
import {
	MAX_BYTES,
	READ_TOKEN_LIMIT,
	mentionsDisabled,
	parseMentions,
	resolveMentions,
	type MentionEnv
} from './mentions.ts';

const cwd = '/home/you/sleeper';
const env: Env = { cwd, home: '/home/you' };
const files = makeVfs(cwd, {
	'src/fares.ts': 'export const CENTS_PER_KM = { seat: 9, sleeper: 21 };\n',
	'src/legacy/tariff.cjs': 'module.exports = {};\n',
	'src/cabins.ts': 'export {};\n',
	'migrations/CLAUDE.md': '# Migrations\n',
	'migrations/001_routes.sql': 'CREATE TABLE routes (id TEXT);\n',
	'.env': 'DATABASE_PATH=data/sleeper.db\n',
	'data/export.xlsx': 'PK…',
	'data/big.json': 'x'.repeat(MAX_BYTES + 1),
	'data/wide.txt': 'word '.repeat(30_000),
	'CLAUDE.md': '# sleeper\n',
	'.claude/rules/fares.md': "---\npaths:\n  - 'src/fares.ts'\n---\n# Fares\n"
});
const base: MentionEnv = { cwd, files, rules: [], mode: 'default', env };
const one = (prompt: string, e: Partial<MentionEnv> = {}) =>
	resolveMentions(prompt, { ...base, ...e });

describe('parseMentions', () => {
	it('finds each @path, several per message (CW: "@file1.js and @file2.js")', () => {
		expect(parseMentions('Compare @src/fares.ts and @src/cabins.ts.')).toEqual([
			'src/fares.ts',
			'src/cabins.ts'
		]);
	});
	it('takes relative and absolute paths (CW tips)', () => {
		expect(parseMentions('Explain @/home/you/sleeper/src/fares.ts')).toEqual([
			'/home/you/sleeper/src/fares.ts'
		]);
	});
	it('assumed: an @ inside a word (an e-mail address) is no mention', () => {
		expect(parseMentions('Mail ops@nighttrain.example about it')).toEqual([]);
	});
});

describe('resolveMentions', () => {
	it('a file: its contents come with the message (CW 1)', () => {
		const [m] = one('Explain the logic in @src/fares.ts');
		expect(m).toMatchObject({ kind: 'file', path: `${cwd}/src/fares.ts` });
		expect(m.tokens).toBeGreaterThan(5);
	});

	it('a directory: a listing, not contents (CW 2, tips)', () => {
		const [m] = one("What's the structure of @src?");
		expect(m).toMatchObject({ kind: 'directory', listing: ['cabins.ts', 'fares.ts', 'legacy/'] });
	});

	it('a file a Read deny rule matches isn’t included (CW: block specific paths)', () => {
		const [m] = one('What is in @.env?', { rules: rulesOf({ deny: ['Read(./.env)'] }, 'project') });
		expect(m).toMatchObject({ kind: 'pathOnly', reason: 'denied' });
	});

	it('a file Read refuses as binary: the path, not the contents (TR)', () => {
		expect(one('Sum @data/export.xlsx')[0]).toMatchObject({ kind: 'pathOnly', reason: 'binary' });
	});

	it('a text file over 256 KB isn’t included (CW 1)', () => {
		expect(one('Read @data/big.json')[0]).toMatchObject({ kind: 'pathOnly', reason: 'tooBig' });
	});

	it('a file over the 25,000-token Read limit isn’t included; the limit can be raised (CW 1, TR)', () => {
		expect(READ_TOKEN_LIMIT).toBe(25_000);
		expect(one('Read @data/wide.txt')[0]).toMatchObject({ kind: 'pathOnly', reason: 'overTokens' });
		expect(one('Read @data/wide.txt', { readLimit: 100_000 })[0].kind).toBe('file');
	});

	it('CLAUDE_CODE_DISABLE_FILE_MENTIONS: only the paths, for files and directories (CW, EV)', () => {
		const ms = one('@src/fares.ts @src', { disabled: true });
		expect(ms.map((m) => [m.kind, m.reason])).toEqual([
			['pathOnly', 'disabled'],
			['pathOnly', 'disabled']
		]);
	});

	it('assumed: a path that doesn’t exist stays text', () => {
		expect(one('Fix @src/couchettes.ts')[0]).toMatchObject({ kind: 'missing', tokens: 0 });
	});
});

describe('which CLAUDE.md files a file mention adds (CW tips, memory#path-specific-rules)', () => {
	const vfs = new Map(
		[...files].filter(([p]) => p.endsWith('CLAUDE.md') || p.includes('/.claude/rules/'))
	);
	const loaded = (path: string, tool: 'Mention' | 'Read') =>
		loadMemory(vfs, env, { touched: [{ tool, path: `${cwd}/${path}` }] })
			.loaded.filter((m) => m.trigger)
			.map((m) => m.path.replace(`${cwd}/`, ''));

	it('the file’s directory’s CLAUDE.md', () => {
		expect(loaded('migrations/001_routes.sql', 'Mention')).toEqual(['migrations/CLAUDE.md']);
	});
	it('no path-scoped rule: those load on Read, Write or Edit only', () => {
		expect(loaded('src/fares.ts', 'Mention')).toEqual([]);
		expect(loaded('src/fares.ts', 'Read')).toEqual(['.claude/rules/fares.md']);
	});
});

describe('mentionsDisabled (EV, SR)', () => {
	const on = '{ "env": { "CLAUDE_CODE_DISABLE_FILE_MENTIONS": "1" } }';
	it('from your shell or user settings', () => {
		expect(mentionsDisabled({}, '1')).toMatchObject({ disabled: true, from: 'shell' });
		expect(mentionsDisabled({ user: on })).toMatchObject({ disabled: true, from: 'user' });
	});
	it('also from --settings and managed settings', () => {
		expect(mentionsDisabled({ cli: on }).disabled).toBe(true);
		expect(mentionsDisabled({ managed: on }).disabled).toBe(true);
	});
	it('ignored in project and local settings', () => {
		expect(mentionsDisabled({ project: on, local: on })).toEqual({
			disabled: false,
			ignored: ['local', 'project']
		});
	});
	it('a settings file’s value beats the shell’s', () => {
		const off = '{ "env": { "CLAUDE_CODE_DISABLE_FILE_MENTIONS": "0" } }';
		expect(mentionsDisabled({ user: off }, '1')).toMatchObject({ disabled: false, from: 'user' });
	});
});
