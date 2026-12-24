// Cases from headless (#basic-usage, #auto-approve-tools, #create-a-commit, #get-structured-output,
// #start-faster-with-bare-mode), cli-reference#cli-flags and permission-modes
// (#which-mode-a-session-starts-in, #which-mode-a-non-interactive-run-starts-in).

import { describe, expect, it } from 'vitest';
import type { Env, ToolCall } from '../permissions/types.ts';
import { parseCommand, runHeadless, splitTools, type RunInput } from './run.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const calls: ToolCall[] = [
	{ tool: 'Bash', command: 'git diff --staged' },
	{ tool: 'Bash', command: 'git commit -m "Fix fares"' },
	{ tool: 'Edit', path: '/home/you/sleeper/src/fares.ts' }
];
const run = (command: string, extra: Partial<RunInput> = {}) =>
	runHeadless({ command, calls, env, answer: () => 'done', ...extra });
const statuses = (command: string, extra: Partial<RunInput> = {}) =>
	run(command, extra).results.map((r) => r.status);

describe('reading the command line (cli-reference#cli-flags)', () => {
	it('--allowedTools takes several arguments or a comma-separated list', () => {
		expect(
			parseCommand('claude -p "q" --allowedTools "Bash(npm test)" "Read"').flags.allowedTools
		).toEqual(['Bash(npm test)', 'Read']);
		expect(
			parseCommand('claude -p "q" --allowedTools "Read,Edit,Bash"').flags.allowedTools
		).toEqual(['Read', 'Edit', 'Bash']);
		expect(splitTools('Bash(git commit *),Read')).toEqual(['Bash(git commit *)', 'Read']);
	});

	it('manual is default; an unknown flag or value is an error before the run starts', () => {
		expect(parseCommand('claude -p "q" --permission-mode manual').flags.permissionMode).toBe(
			'default'
		);
		expect(run('claude -p "q" --permision-mode dontAsk').errors).toEqual([
			{ code: 'unknownOption', arg: '--permision-mode' }
		]);
		expect(run('claude -p "q" --output-format yaml').errors[0]).toMatchObject({ code: 'badValue' });
		expect(run('claude -p').errors).toEqual([{ code: 'noPrompt' }]);
	});
});

describe('permissions in a -p run', () => {
	it('with no mode set, -p starts in Manual (default); a terminal session in auto', () => {
		expect(run('claude -p "q"')).toMatchObject({ mode: 'default', modeFrom: 'builtIn' });
		expect(run('claude')).toMatchObject({ mode: 'auto', modeFrom: 'builtIn' });
		expect(
			run('claude -p "q"', { settings: { user: '{"permissions":{"defaultMode":"acceptEdits"}}' } })
		).toMatchObject({ mode: 'acceptEdits', modeFrom: 'user' });
	});

	it('the docs’ commit example: git diff --staged is read-only, Bash(git commit *) approves the commit', () => {
		expect(
			statuses(
				'claude -p "Look at my staged changes and create an appropriate commit" --allowedTools "Bash(git commit *)"'
			)
		).toEqual(['runs', 'runs', 'noPrompt']);
	});

	it('a call that would ask is denied, and listed in permission_denials', () => {
		const r = run('claude -p "q" --output-format json');
		expect(r.results.map((x) => x.status)).toEqual(['runs', 'noPrompt', 'noPrompt']);
		expect(r.stdout).toMatchObject({
			type: 'result',
			subtype: 'success',
			is_error: false,
			result: 'done',
			permission_denials: [
				{ tool_name: 'Bash', tool_input: { command: 'git commit -m "Fix fares"' } },
				{ tool_name: 'Edit', tool_input: { file_path: '/home/you/sleeper/src/fares.ts' } }
			]
		});
		expect(r.exitCode).toBe(0);
	});

	it('the same calls in an interactive session ask you', () => {
		expect(statuses('claude --permission-mode default')).toEqual(['runs', 'asks', 'asks']);
	});

	it('acceptEdits approves the edit, not the commit; dontAsk denies both', () => {
		expect(statuses('claude -p "q" --permission-mode acceptEdits')).toEqual([
			'runs',
			'noPrompt',
			'runs'
		]);
		expect(statuses('claude -p "q" --permission-mode dontAsk')).toEqual([
			'runs',
			'denied',
			'denied'
		]);
	});

	it('--disallowedTools: a bare name removes the tool, a scoped rule denies matching calls', () => {
		expect(statuses('claude -p "q" --allowedTools Edit --disallowedTools Edit')).toEqual([
			'runs',
			'noPrompt',
			'removed'
		]);
		expect(
			statuses('claude -p "q" --allowedTools "Bash(git *)" --disallowedTools "Bash(git commit *)"')
		).toEqual(['runs', 'denied', 'noPrompt']);
	});

	it('auto mode: a classifier decides, which the simulator leaves out', () => {
		expect(run('claude -p "q" --permission-mode auto')).toMatchObject({
			mode: 'auto',
			results: []
		});
	});
});

describe('startup and output (headless#start-faster-with-bare-mode, #get-structured-output)', () => {
	it('-p loads CLAUDE.md, runs hooks and connects .mcp.json servers without asking; --bare skips them', () => {
		expect(run('claude -p "q"').startup).toEqual({
			claudeMd: 'loads',
			hooks: 'run',
			mcpJson: 'connectsWithoutAsking',
			needsApiKey: false
		});
		expect(run('claude --bare -p "q"').startup).toEqual({
			claudeMd: 'skipped',
			hooks: 'skipped',
			mcpJson: 'skipped',
			needsApiKey: true
		});
	});

	it('--bare still applies the settings files’ permission rules', () => {
		const settings = { project: '{"permissions":{"allow":["Edit(src/**)"]}}' };
		expect(statuses('claude --bare -p "q"', { settings })[2]).toBe('runs');
	});

	it('text prints the answer; stream-json ends with the result message', () => {
		expect(run('claude -p "q"').stdout).toBe('done');
		const lines = run('claude -p "q" --output-format stream-json --verbose').stdout as {
			type: string;
		}[];
		expect(lines[0]).toMatchObject({ type: 'system', subtype: 'init', permissionMode: 'default' });
		expect(lines.at(-1)).toMatchObject({ type: 'result', result: 'done' });
	});
});
