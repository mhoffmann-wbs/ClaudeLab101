// Every case here is a table row or an example from the docs, cited by anchor on
// https://code.claude.com/docs/en/permissions (P#…) or …/permission-modes (M#…).
// Change a case only when the docs change, and cite the new wording.

import { describe, expect, it } from 'vitest';
import { bashPatternMatches, isReadOnly, splitCommand, stripCommand } from './bash.ts';
import { decide, domainMatches } from './decide.ts';
import { isProtected, pathMatches } from './paths.ts';
import { parseRule, rulesOf } from './rules.ts';
import type { Env, Mode, RuleKind, Source } from './types.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

describe('Bash wildcard patterns (P#wildcard-patterns)', () => {
	const table: [string, string[], string[]][] = [
		['npm run build', ['npm run build'], ['npm run build --watch']],
		['npm run *', ['npm run build', 'npm run test --watch', 'npm run'], ['npm install']],
		[
			'git log * main',
			['git log --oneline main', 'git log -5 main', 'git log --output=<file> main'],
			['git log main', 'git push origin main']
		],
		[
			'git * main',
			['git merge main', 'git push origin main', 'git -c core.fsmonitor=<script> diff main'],
			['git log']
		],
		['* --version', ['node --version', "bash -c 'echo hi' --version"], ['node -v']],
		['ls *', ['ls -la', 'ls'], ['lsof']],
		['ls*', ['ls -la', 'lsof'], []],
		['* --help *', ['npm --help x'], ['npm --help']],
		['ls:*', ['ls -la', 'ls'], ['lsof']]
	];
	for (const [rule, yes, no] of table)
		it(`Bash(${rule})`, () => {
			for (const c of yes) expect(bashPatternMatches(rule, c), c).toBe(true);
			for (const c of no) expect(bashPatternMatches(rule, c), c).toBe(false);
		});

	it('reads `:*` only at the end (`git:* push` is literal)', () => {
		expect(bashPatternMatches('git:* push', 'git status push')).toBe(false);
	});
});

describe('compound commands and wrappers (P#compound-commands, P#wrappers)', () => {
	it('splits at every separator', () => {
		expect(splitCommand('a && b || c; d | e |& f & g\nh').parts).toEqual([
			'a',
			'b',
			'c',
			'd',
			'e',
			'f',
			'g',
			'h'
		]);
	});

	it('keeps separators inside quotes', () => {
		expect(splitCommand(`echo "a && b" && ls`).parts).toEqual([`echo "a && b"`, 'ls']);
	});

	it('finds commands in substitutions and subshells', () => {
		expect(splitCommand('cd /tmp && git clean -f').parts).toContain('git clean -f');
		expect(splitCommand('echo "$(git clean -f)"').nested).toEqual(['git clean -f']);
		expect(splitCommand('(cd app && npm test)').nested).toEqual(['cd app', 'npm test']);
	});

	it('marks a dangling && as unparseable', () => {
		expect(splitCommand('npm test &&').unparseable).toBe(true);
	});

	it('strips the wrappers', () => {
		expect(stripCommand('timeout 30 npm test', 'allow').command).toBe('npm test');
		for (const w of ['time', 'nohup', 'builtin', 'noglob', 'command'])
			expect(stripCommand(`${w} npm test`, 'allow').command).toBe('npm test');
		expect(stripCommand('nice -n 5 npm test', 'allow').command).toBe('npm test');
		expect(stripCommand('stdbuf -o L npm test', 'allow').command).toBe('npm test');
		expect(stripCommand('xargs grep pattern', 'allow').command).toBe('grep pattern');
		expect(stripCommand('xargs -n1 grep pattern', 'allow').command).toBe('xargs -n1 grep pattern');
		expect(stripCommand('command -v npm', 'allow').command).toBe('command -v npm');
	});

	it('matches past variables: allow only safe ones, deny and ask any', () => {
		expect(stripCommand('NODE_ENV=test npm test', 'allow').command).toBe('npm test');
		expect(stripCommand('FOO=bar rm -rf tmp/', 'allow').command).toBe('FOO=bar rm -rf tmp/');
		expect(stripCommand('FOO=bar rm -rf tmp/', 'deny').command).toBe('rm -rf tmp/');
	});

	it('takes redirections out and reports their targets (P#redirections)', () => {
		const s = stripCommand('ls > out.txt 2>&1', 'allow');
		expect(s.command).toBe('ls');
		expect(s.writes).toEqual(['out.txt']);
		expect(stripCommand('grep -r x . 2>/dev/null', 'allow').writes).toEqual([]);
	});
});

describe('read-only commands (P#read-only-commands)', () => {
	it('knows the built-in set', () => {
		for (const c of ['ls', 'cat README.md', 'pwd', 'grep -r cabin src', 'git status', 'git log -5'])
			expect(isReadOnly(c), c).toBe(true);
		for (const c of ['npm test', 'git push', 'rm x', 'lsof']) expect(isReadOnly(c), c).toBe(false);
	});

	it('find with an action, or an unquoted glob on a write-capable command, prompts', () => {
		expect(isReadOnly("find . -name '*.tmp' -delete")).toBe(false);
		expect(isReadOnly('find build -type f -exec rm {} +')).toBe(false);
		expect(isReadOnly("find . -name '*.ts'")).toBe(true);
		expect(isReadOnly('find . -name *.ts')).toBe(false);
		expect(isReadOnly('ls *.ts')).toBe(true);
	});
});

const rules = (
	deny: string[] = [],
	ask: string[] = [],
	allow: string[] = [],
	source: Source = 'project'
) => rulesOf({ deny, ask, allow }, source);
const bash = (command: string) => ({ tool: 'Bash' as const, command });

describe('deny, then ask, then allow (P#manage-permissions)', () => {
	it('a broad deny beats a narrower allow', () => {
		const r = rules(['Bash(aws *)'], [], ['Bash(aws s3 ls)']);
		expect(decide(bash('aws s3 ls'), r, 'default', env)).toMatchObject({
			decision: 'deny',
			reason: 'denyRule'
		});
	});

	it('an ask rule prompts even when a more specific allow matches', () => {
		const r = rules([], ['Bash(git *)'], ['Bash(git commit *)']);
		expect(decide(bash('git commit -m x'), r, 'default', env).decision).toBe('ask');
	});

	it('the example config: npm scripts and commits run, pushes are refused', () => {
		const r = rules(['Bash(git push *)'], [], ['Bash(npm run *)', 'Bash(git commit *)']);
		expect(decide(bash('npm run test'), r, 'default', env).decision).toBe('allow');
		expect(decide(bash('git commit -m "Add cabin"'), r, 'default', env).decision).toBe('allow');
		expect(decide(bash('git push origin main'), r, 'default', env).decision).toBe('deny');
		// "A push written another way, such as `git -C . push`, isn't matched"
		expect(decide(bash('git -C . push'), r, 'default', env)).toMatchObject({
			decision: 'ask',
			reason: 'prompt'
		});
	});

	it('Bash(safe-cmd *) does not cover safe-cmd && other-cmd', () => {
		const r = rules([], [], ['Bash(npm test *)']);
		expect(decide(bash('npm test && npm publish'), r, 'default', env).decision).toBe('ask');
		expect(decide(bash('npm test && git status'), r, 'default', env).decision).toBe('allow');
	});

	it('deny and ask see any subcommand, nested ones too', () => {
		const r = rules([], ['Bash(git clean *)']);
		expect(decide(bash('cd /tmp && git clean -f'), r, 'default', env).reason).toBe('askRule');
		expect(decide(bash('echo "$(git clean -f)"'), r, 'default', env).reason).toBe('askRule');
		// …and an ask rule prompts even in bypassPermissions (M#actions-no-mode-auto-approves)
		expect(decide(bash('git clean -f'), r, 'bypassPermissions', env).decision).toBe('ask');
	});

	it('a dangling && is not approved by an allow rule', () => {
		const r = rules([], [], ['Bash(npm *)']);
		expect(decide(bash('npm test &&'), r, 'default', env)).toMatchObject({
			decision: 'ask',
			unparseable: true
		});
	});

	it('a nested command must be allowed too', () => {
		expect(decide(bash('echo $(npm publish)'), [], 'default', env).decision).toBe('ask');
	});

	it('wrappers and safe variables are stripped before allow rules match', () => {
		const r = rules([], [], ['Bash(npm test *)']);
		expect(decide(bash('timeout 30 npm test'), r, 'default', env).decision).toBe('allow');
		expect(decide(bash('NODE_ENV=test npm test'), r, 'default', env).decision).toBe('allow');
		const d = rules(['Bash(rm *)']);
		expect(decide(bash('FOO=bar rm -rf tmp/'), d, 'default', env).decision).toBe('deny');
	});

	it('`Bash` and `Bash(*)` match every command', () => {
		expect(parseRule('Bash(*)', 'deny', 'project')?.specifier).toBeUndefined();
		expect(decide(bash('ls'), rules(['Bash(*)']), 'default', env).decision).toBe('deny');
	});
});

describe('modes (M#available-modes, M#auto-approve-file-edits-with-acceptedits-mode)', () => {
	const call = bash('npm test');
	const cases: [Mode, string][] = [
		['default', 'ask'],
		['acceptEdits', 'ask'],
		['dontAsk', 'deny'],
		['bypassPermissions', 'allow']
	];
	for (const [mode, decision] of cases)
		it(`an unapproved command in ${mode}: ${decision}`, () => {
			expect(decide(call, [], mode, env).decision).toBe(decision);
		});

	it('deny rules block in every mode, including bypassPermissions', () => {
		expect(decide(call, rules(['Bash(npm test)']), 'bypassPermissions', env).decision).toBe('deny');
	});

	it('dontAsk denies what an ask rule would prompt for, and runs allowed calls', () => {
		expect(decide(call, rules([], ['Bash(npm *)']), 'dontAsk', env).reason).toBe('askRuleDontAsk');
		expect(decide(call, rules([], [], ['Bash(npm test)']), 'dontAsk', env).decision).toBe('allow');
		expect(decide(bash('git status'), [], 'dontAsk', env).decision).toBe('allow');
	});

	it('acceptEdits approves filesystem commands in the working directory', () => {
		for (const c of [
			'mkdir -p src/cabins',
			'touch notes.md',
			'mv a.ts b.ts',
			'cp a b',
			'rm old.ts'
		])
			expect(decide(bash(c), [], 'acceptEdits', env).decision, c).toBe('allow');
		for (const c of [
			'mkdir /tmp/x',
			'cp a ../b',
			'touch -t 2001 x',
			'timeout 5 touch x',
			'rm -rf .'
		])
			expect(decide(bash(c), [], 'acceptEdits', env).decision, c).toBe('ask');
		expect(decide(bash('mkdir src/cabins'), [], 'default', env).decision).toBe('ask');
	});
});

describe('Read and Edit paths (P#how-path-patterns-match)', () => {
	const at = (p: string) => `${env.cwd}/${p}`;
	const m = (pattern: string, kind: RuleKind, path: string, source: Source = 'project') =>
		pathMatches(pattern, kind, source, path, env);

	it('the src/** table', () => {
		expect(m('src/**', 'allow', at('src/app.ts'))).toBe(true);
		expect(m('src/**', 'allow', at('vendor/pkg/src/lib.js'))).toBe(false);
		expect(m('src/**', 'deny', at('src/app.ts'))).toBe(true);
		expect(m('src/**', 'deny', at('vendor/pkg/src/lib.js'))).toBe(true);
		for (const kind of ['allow', 'deny'] as const) {
			expect(m('/src/**', kind, at('src/app.ts'))).toBe(true);
			expect(m('/src/**', kind, at('vendor/pkg/src/lib.js'))).toBe(false);
			expect(m('**/src/**', kind, at('src/app.ts'))).toBe(true);
			expect(m('**/src/**', kind, at('vendor/pkg/src/lib.js'))).toBe(true);
		}
	});

	it('a bare filename matches at any depth below the anchor', () => {
		expect(m('.env', 'deny', at('.env'))).toBe(true);
		expect(m('.env', 'deny', at('config/.env'))).toBe(true);
		expect(m('**/.env', 'deny', at('config/.env'))).toBe(true);
		expect(m('.env', 'deny', '/home/you/other/.env')).toBe(false);
		expect(m('//**/.env', 'deny', '/home/you/other/.env')).toBe(true);
	});

	it('anchors: // root, ~/ home, / the settings source, ./ the current directory', () => {
		expect(m('//tmp/scratch.txt', 'allow', '/tmp/scratch.txt')).toBe(true);
		expect(m('~/.zshrc', 'deny', '/home/you/.zshrc')).toBe(true);
		expect(m('/docs/**', 'allow', at('docs/a.md'))).toBe(true);
		expect(m('/docs/**', 'allow', '/docs/a.md')).toBe(false);
		// In user settings a /path anchors at ~/.claude
		expect(m('/secrets/**', 'deny', '/home/you/.claude/secrets/k', 'user')).toBe(true);
		expect(m('/secrets/**', 'deny', at('secrets/k'), 'user')).toBe(false);
		expect(m('./.env', 'deny', at('.env'))).toBe(true);
	});

	it('* stays in one segment, but a matched directory covers everything under it', () => {
		expect(m('src/*', 'allow', at('src/deep/a.ts'))).toBe(true);
		expect(m('*.env', 'deny', at('config/prod.env'))).toBe(true);
	});

	it('a Read deny rule also blocks Edit and Write on the path', () => {
		const r = rules(['Read(./.env)']);
		expect(decide({ tool: 'Read', path: '.env' }, r, 'default', env).reason).toBe('denyRule');
		expect(decide({ tool: 'Edit', path: '.env' }, r, 'default', env).reason).toBe(
			'readDenyBlocksEdit'
		);
		expect(decide({ tool: 'Write', path: '.env' }, r, 'bypassPermissions', env).decision).toBe(
			'deny'
		);
	});

	it('Write(path) rules never match; Edit rules cover Write', () => {
		expect(
			decide({ tool: 'Write', path: 'docs/a.md' }, rules(['Write(docs/**)']), 'default', env)
				.decision
		).toBe('ask');
		expect(
			decide({ tool: 'Write', path: 'docs/a.md' }, rules(['Edit(docs/**)']), 'default', env)
				.decision
		).toBe('deny');
	});

	it('reads in the working directory need no approval; edits do, unless acceptEdits', () => {
		expect(decide({ tool: 'Read', path: 'src/app.ts' }, [], 'default', env).decision).toBe('allow');
		expect(decide({ tool: 'Read', path: '/etc/hosts' }, [], 'default', env).decision).toBe('ask');
		expect(decide({ tool: 'Edit', path: 'src/app.ts' }, [], 'default', env).decision).toBe('ask');
		expect(decide({ tool: 'Edit', path: 'src/app.ts' }, [], 'acceptEdits', env).decision).toBe(
			'allow'
		);
		expect(decide({ tool: 'Edit', path: '/tmp/x' }, [], 'acceptEdits', env).decision).toBe('ask');
	});
});

describe('protected paths (M#protected-paths)', () => {
	it('knows the directories and files', () => {
		expect(isProtected(`${env.cwd}/.git/config`)).toBe(true);
		expect(isProtected(`${env.cwd}/.claude/settings.json`)).toBe(true);
		expect(isProtected(`${env.home}/.zshrc`)).toBe(true);
		expect(isProtected(`${env.cwd}/src/git.ts`)).toBe(false);
	});

	it('each mode has its own rule, and allow rules do not pre-approve', () => {
		const call = { tool: 'Edit' as const, path: '.claude/settings.json' };
		const allow = rules([], [], ['Edit(.claude/**)']);
		expect(decide(call, allow, 'default', env).reason).toBe('protectedPath');
		expect(decide(call, allow, 'acceptEdits', env).decision).toBe('ask');
		expect(decide(call, allow, 'dontAsk', env).decision).toBe('deny');
		expect(decide(call, allow, 'bypassPermissions', env).decision).toBe('allow');
	});
});

describe('WebFetch domains (P#webfetch) and tool-name globs (P#tool-name-wildcards)', () => {
	it('matches hosts as the docs describe', () => {
		expect(domainMatches('domain:example.com', 'https://example.com/x')).toBe(true);
		expect(domainMatches('domain:example.com', 'https://api.example.com/x')).toBe(false);
		expect(domainMatches('domain:*.example.com', 'https://a.b.example.com/')).toBe(true);
		expect(domainMatches('domain:*.example.com', 'https://example.com/')).toBe(false);
		expect(domainMatches('domain:Example.COM.', 'https://example.com/')).toBe(true);
		expect(domainMatches('domain:*', 'https://anything.dev/')).toBe(true);
	});

	it('deny mcp__* blocks every MCP tool; an unanchored allow glob approves nothing', () => {
		const tool = 'mcp__github__create_pull_request';
		expect(decide({ tool }, rules(['mcp__*']), 'default', env).decision).toBe('deny');
		expect(decide({ tool }, rules([], [], ['mcp__*']), 'default', env).decision).toBe('ask');
		expect(decide({ tool }, rules([], [], ['mcp__github__*']), 'default', env).decision).toBe(
			'allow'
		);
		expect(
			decide(
				{ tool: 'mcp__github__get_issue' },
				rules([], [], ['mcp__github__get_*']),
				'default',
				env
			).decision
		).toBe('allow');
	});
});
