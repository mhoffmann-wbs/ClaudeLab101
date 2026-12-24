// Pins what automation/headless claims, through sim/headless (play.ts), and that the starter has
// what the terminal task uses.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { command, fixedCommand, SUMMARY, terminalCommand, tries } from './examples.ts';
import { play } from './play.ts';

const statuses = (c: string) => play(c).results.map((r) => r.status);

describe('automation/headless', () => {
	it('as written: Manual mode; npm test runs by the rule, git log because it only reads, Write is denied', () => {
		const r = play(command);
		expect(r.errors).toEqual([]);
		expect(r).toMatchObject({ mode: 'default', modeFrom: 'builtIn', exitCode: 0 });
		expect(r.results.map((x) => [x.status, x.outcome?.reason])).toEqual([
			['runs', 'allowRule'],
			['runs', 'readOnly'],
			['noPrompt', 'prompt']
		]);
	});

	it('the json output: a success result that names the denied Write in permission_denials', () => {
		expect(play(command).stdout).toMatchObject({
			type: 'result',
			subtype: 'success',
			is_error: false,
			result: expect.stringContaining(`couldn’t write ${SUMMARY}`),
			permission_denials: [
				{ tool_name: 'Write', tool_input: { file_path: `/home/you/sleeper/${SUMMARY}` } }
			]
		});
	});

	it('the fix: Edit(logs/**) approves the Write, nothing is denied', () => {
		const r = play(fixedCommand);
		expect(r.results.map((x) => x.status)).toEqual(['runs', 'runs', 'runs']);
		expect(r.stdout).toMatchObject({ permission_denials: [] });
	});

	it('try 1: Write(logs/**) never matches a write; Edit(logs/**) does', () => {
		expect(statuses(tries.writeRule)[2]).toBe('noPrompt');
		expect(statuses(tries.editRule)[2]).toBe('runs');
	});

	it('try 2: acceptEdits writes the file but denies npm test; dontAsk changes nothing here', () => {
		expect(statuses(tries.acceptEdits)).toEqual(['noPrompt', 'runs', 'runs']);
		expect(play(tries.acceptEdits).stdout).toMatchObject({
			result: expect.stringContaining('couldn’t run npm test')
		});
		const dontAsk = play(tries.dontAsk);
		expect(dontAsk.mode).toBe('dontAsk');
		expect(dontAsk.results.map((x) => x.status === 'runs')).toEqual([true, true, false]);
	});

	it('try 3: --bare skips CLAUDE.md, hooks and .mcp.json and needs an API key; without it .mcp.json connects unasked', () => {
		expect(play(tries.bare).startup).toEqual({
			claudeMd: 'skipped',
			hooks: 'skipped',
			mcpJson: 'skipped',
			needsApiKey: true
		});
		expect(statuses(tries.bare)).toEqual(statuses(command));
		expect(play(command).startup?.mcpJson).toBe('connectsWithoutAsking');
	});

	it('text output prints only the answer', () => {
		expect(play(command.replace(' --output-format json', '')).stdout).toEqual(
			expect.stringContaining('All 16 tests pass.')
		);
	});
});

describe('automation/headless starter and terminal task', () => {
	const root = resolve(import.meta.dirname, '../../../../../starter/sleeper');

	it('the starter has logs/ and 16 tests, and its latest commit is the one the answer names', () => {
		expect(existsSync(join(root, 'logs'))).toBe(true);
		const zip = readFileSync(resolve(root, '../../scripts/zip_starter.mjs'), 'utf8');
		expect(zip).toContain('sleeper 0.4: routes, cabins, fares, seat maps');
		const tests = readdirSync(join(root, 'test')).flatMap(
			(f) => readFileSync(join(root, 'test', f), 'utf8').match(/^test\(/gm) ?? []
		);
		expect(tests).toHaveLength(16);
	});

	it('the content runs the commands examples.ts names', () => {
		for (const lang of ['en', 'de']) {
			const text = readFileSync(`${import.meta.dirname}/content.${lang}.md`, 'utf8');
			expect(text).toContain('command={terminalCommand}');
			expect(text).toContain('Edit(logs/**)');
		}
		expect(terminalCommand).toBe(command);
	});
});
