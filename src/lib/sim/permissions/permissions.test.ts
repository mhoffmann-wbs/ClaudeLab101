// Every case here is a table row or an example from the docs, cited by anchor on
// https://code.claude.com/docs/en/permissions (P#…) or …/permission-modes (M#…).
// Change a case only when the docs change, and cite the new wording.

import { describe, expect, it } from 'vitest';
import { bashPatternMatches, isReadOnly, splitCommand, stripCommand } from './bash.ts';
import { decide, domainMatches } from './decide.ts';
import { isProtected, pathMatches } from './paths.ts';
import { parseRule, rulesOf } from './rules.ts';
import type { Env, Mode, RuleKind, Source, ToolCall } from './types.ts';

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

describe('exec wrappers and find actions (P#exec-wrappers-and-find-actions)', () => {
	const ask = (command: string, allow: string[]) =>
		decide({ tool: 'Bash', command }, rulesOf({ allow }, 'local'), 'default', env).decision;

	it('a prefix rule like Bash(watch *) or Bash(find *) can’t approve them', () => {
		expect(ask('watch npm test', ['Bash(watch *)'])).toBe('ask');
		for (const w of ['setsid', 'ionice', 'flock'])
			expect(ask(`${w} npm test`, [`Bash(${w} *)`])).toBe('ask');
		for (const a of ['-exec rm {} ;', '-delete', '-rm', '-fprint out.txt', '-files0-from list'])
			expect(ask(`find build -type f ${a}`, ['Bash(find *)']), a).toBe('ask');
	});

	it('an exact-match rule for the full command approves it', () => {
		expect(ask('find build -type f -delete', ['Bash(find build -type f -delete)'])).toBe('allow');
	});

	it('with a * in the command, the rule reads as a wildcard and the command still prompts', () => {
		expect(ask(`find . -name '*.tmp' -delete`, [`Bash(find . -name '*.tmp' -delete)`])).toBe('ask');
	});

	it('find without an action is unaffected', () => {
		expect(ask('find build -type f -name x', ['Bash(find *)'])).toBe('allow');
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

// --- Phase 2: the rest of the permission system -------------------------------------------------

const shared = '/home/you/shared';
const withShared: Env = { ...env, additionalDirectories: [shared] };
const run = (
	call: ToolCall,
	rules: { allow?: string[]; ask?: string[]; deny?: string[] } = {},
	mode: Mode = 'default',
	e: Env = env
) => decide(call, rulesOf(rules, 'project'), mode, e);
const sh = (command: string, input?: Record<string, unknown>): ToolCall => ({
	tool: 'Bash',
	command,
	input
});
const file = (tool: 'Read' | 'Edit' | 'Write' | 'Grep', path: string): ToolCall => ({ tool, path });

describe('working directories (P#working-directories, P#block-file-tool-reads-and-writes-outside-the-working-directories)', () => {
	it('an additional directory is readable without a prompt; edits follow the mode', () => {
		expect(run(file('Read', `${shared}/fares.json`)).decision).toBe('ask');
		expect(run(file('Read', `${shared}/fares.json`), {}, 'default', withShared).reason).toBe(
			'readOnly'
		);
		expect(run(file('Edit', `${shared}/fares.json`), {}, 'default', withShared).decision).toBe(
			'ask'
		);
		expect(run(file('Edit', `${shared}/fares.json`), {}, 'acceptEdits', withShared).reason).toBe(
			'acceptEdits'
		);
	});

	it('read-only commands prompt on paths outside the working directories (P#read-only-commands)', () => {
		expect(run(sh('cat /etc/hosts')).decision).toBe('ask');
		expect(run(sh('cat ../shared/fares.json')).decision).toBe('ask');
		expect(run(sh('cat ../shared/fares.json'), {}, 'default', withShared).reason).toBe('readOnly');
		expect(run(sh('cat src/fares.ts')).reason).toBe('readOnly');
		expect(run(sh('echo /etc/hosts')).reason).toBe('readOnly');
	});

	it('acceptEdits commands only for paths in the working directory or additionalDirectories (M#auto-approve-file-edits-with-acceptedits-mode)', () => {
		expect(run(sh(`mkdir ${shared}/cabins`), {}, 'acceptEdits').decision).toBe('ask');
		expect(run(sh(`mkdir ${shared}/cabins`), {}, 'acceptEdits', withShared).reason).toBe(
			'acceptEdits'
		);
		expect(run(sh(`mkdir ${env.cwd}/cabins`), {}, 'acceptEdits').reason).toBe('acceptEdits');
	});

	it('a bare-filename deny rule also anchors at each additional directory (P#how-deep-a-pattern-matches)', () => {
		expect(
			run(file('Read', `${shared}/.env`), { deny: ['Read(.env)'] }, 'default', withShared).reason
		).toBe('denyRule');
	});

	it('the block-outside keys make the file tools refuse, even in bypassPermissions', () => {
		const blocked: Env = { ...env, blockReadsOutside: true, blockWritesOutside: true };
		for (const mode of ['default', 'bypassPermissions'] as Mode[]) {
			expect(run(file('Read', '/etc/hosts'), { allow: ['Read'] }, mode, blocked).reason).toBe(
				'outsideBlocked'
			);
			expect(run(file('Edit', '/tmp/notes.md'), { allow: ['Edit'] }, mode, blocked).reason).toBe(
				'outsideBlocked'
			);
		}
		expect(run(file('Read', `${env.cwd}/README.md`), {}, 'default', blocked).decision).toBe(
			'allow'
		);
	});
});

describe('Edit(*) vs Edit (P#allow-a-file-tool-outside-the-working-directories)', () => {
	it('`Edit(*)` pre-approves only in the working directories, bare `Edit` everywhere', () => {
		expect(run(file('Edit', 'src/fares.ts'), { allow: ['Edit(*)'] }).reason).toBe('allowRule');
		expect(run(file('Edit', '/tmp/notes.md'), { allow: ['Edit(*)'] }).decision).toBe('ask');
		expect(run(file('Edit', '/tmp/notes.md'), { allow: ['Edit'] }).reason).toBe('allowRule');
	});

	it('protected paths still prompt with a bare allow rule', () => {
		expect(run(file('Edit', '.git/config'), { allow: ['Edit'] }).reason).toBe('protectedPath');
	});
});

describe('param:value rules (P#match-by-input-parameter)', () => {
	const agent = (input: Record<string, unknown>): ToolCall => ({ tool: 'Agent', input });

	it('the docs examples: Agent(model:opus), Agent(isolation:worktree), Bash(run_in_background:true)', () => {
		expect(run(agent({ model: 'opus' }), { deny: ['Agent(model:opus)'] }).decision).toBe('deny');
		expect(
			run(agent({ isolation: 'worktree' }), { ask: ['Agent(isolation:worktree)'] }).decision
		).toBe('ask');
		const dev = sh('npm run dev', { run_in_background: true });
		expect(
			run(dev, { deny: ['Bash(run_in_background:true)'], allow: ['Bash(npm run *)'] }).decision
		).toBe('deny');
		expect(
			run(sh('npm run dev'), { deny: ['Bash(run_in_background:true)'], allow: ['Bash(npm run *)'] })
				.decision
		).toBe('allow');
	});

	it('the value is literal: the alias, not a full model ID; an omitted parameter never matches', () => {
		const rules = { deny: ['Agent(model:opus)'] };
		expect(run(agent({ model: 'claude-opus-5-5' }), rules).decision).toBe('allow');
		expect(run(agent({}), { deny: ['Agent(model:*)'] }).decision).toBe('allow');
		expect(run(agent({ isolation: 'worktree' }), { deny: ['Agent(isolation:*)'] }).decision).toBe(
			'deny'
		);
	});

	it('whitespace around the colon is ignored', () => {
		expect(run(agent({ model: 'opus' }), { deny: ['Agent(model : opus)'] }).decision).toBe('deny');
	});

	it('a rule on a primary content field is ignored; `Bash(npm:*)` stays a command prefix', () => {
		expect(parseRule('Bash(command:rm *)', 'deny', 'project')?.inert).toBe(true);
		expect(
			run(sh('rm -rf build'), { deny: ['Bash(command:rm *)'], allow: ['Bash(rm *)'] }).decision
		).toBe('allow');
		expect(parseRule('Bash(npm:*)', 'deny', 'project')?.param).toBeUndefined();
	});

	it('allow rules keep the specifier syntax', () => {
		expect(parseRule('Agent(model:opus)', 'allow', 'project')?.param).toBeUndefined();
	});
});

describe('MCP rules (P#mcp, P#match-a-parameter-on-an-mcp-tool, P#tool-name-wildcards)', () => {
	const mcp = (tool: string, input?: Record<string, unknown>): ToolCall => ({ tool, input });
	const nav = mcp('mcp__puppeteer__puppeteer_navigate');

	it('`mcp__puppeteer`, `mcp__puppeteer__*` and the full name all match', () => {
		for (const rule of [
			'mcp__puppeteer',
			'mcp__puppeteer__*',
			'mcp__puppeteer__puppeteer_navigate'
		])
			expect(run(nav, { allow: [rule] }).reason, rule).toBe('allowRule');
		expect(run(nav).decision).toBe('ask');
	});

	it('an MCP allow rule with parentheses matches no call', () => {
		const rule = 'mcp__github__create_pull_request(repo:sleeper)';
		expect(parseRule(rule, 'allow', 'project')?.inert).toBe(true);
		expect(
			run(mcp('mcp__github__create_pull_request', { repo: 'sleeper' }), { allow: [rule] }).decision
		).toBe('ask');
	});

	it('the docs example: deny create_pull_request when repo starts with acme-private', () => {
		const rules = { deny: ['mcp__github__create_pull_request(repo:acme-private*)'] };
		const pr = (repo: unknown, key = 'repo') =>
			run(mcp('mcp__github__create_pull_request', { [key]: repo }), rules).decision;
		expect(pr('acme-private-api')).toBe('deny');
		expect(pr('ACME-PRIVATE-api')).toBe('deny'); // letter case ignored in the value
		expect(pr('acme-private-api', 'Repo')).toBe('deny'); // … and in the name
		expect(pr(['sleeper', 'acme-private-api'])).toBe('deny'); // any element of a list
		expect(pr({ owner: 'acme' })).toBe('deny'); // an object, without checking the value
		expect(pr('sleeper')).toBe('ask');
	});

	it('server-wide and glob parameter rules are skipped', () => {
		for (const r of ['mcp__github(repo:x)', 'mcp__github__*(repo:x)'])
			expect(parseRule(r, 'deny', 'project')?.inert, r).toBe(true);
	});

	it('a server named reports__v2: allow needs the wildcard form; deny covers it either way', () => {
		const get = mcp('mcp__reports__v2__get');
		expect(run(get, { allow: ['mcp__reports__v2__*'] }).reason).toBe('allowRule');
		for (const rule of ['mcp__reports__v2', 'mcp__reports']) {
			expect(run(get, { allow: [rule] }).decision, rule).toBe('ask');
			expect(run(get, { deny: [rule] }).decision, rule).toBe('deny');
		}
	});

	it('requiresUserInteraction: asks over allow rules and in acceptEdits and bypassPermissions; dontAsk denies (mcp#require-approval-for-a-specific-tool)', () => {
		const grant: ToolCall = { tool: 'mcp__acl__grant_access', requiresUserInteraction: true };
		const allow = { allow: ['mcp__acl__grant_access'] };
		for (const mode of ['default', 'acceptEdits', 'plan', 'bypassPermissions'] as const)
			expect(run(grant, allow, mode), mode).toMatchObject({
				decision: 'ask',
				reason: 'mcpInteraction'
			});
		expect(run(grant, allow, 'dontAsk').reason).toBe('mcpInteractionDontAsk');
		// A deny rule still refuses it; the server's other tools keep their normal behaviour.
		expect(run(grant, { deny: ['mcp__acl'] }).decision).toBe('deny');
		expect(run(mcp('mcp__acl__list'), { allow: ['mcp__acl'] }).decision).toBe('allow');
	});
});

describe('Agent and AskUserQuestion (P#agent-subagents, M#actions-no-mode-auto-approves)', () => {
	const explore: ToolCall = { tool: 'Agent', input: { subagent_type: 'Explore' } };
	const plan: ToolCall = { tool: 'Agent', input: { subagent_type: 'Plan' } };

	it('starting a subagent needs no approval; Agent(Explore) denies that one only', () => {
		expect(run(explore).reason).toBe('noApproval');
		expect(run(explore, {}, 'dontAsk').decision).toBe('allow');
		expect(run(explore, { deny: ['Agent(Explore)'] }).decision).toBe('deny');
		expect(run(plan, { deny: ['Agent(Explore)'] }).decision).toBe('allow');
	});

	it('AskUserQuestion: no allow rule or mode approves it, dontAsk denies it', () => {
		const q: ToolCall = { tool: 'AskUserQuestion' };
		expect(run(q, { allow: ['AskUserQuestion'] }).reason).toBe('userInteraction');
		expect(run(q, {}, 'bypassPermissions').decision).toBe('ask');
		expect(run(q, { allow: ['AskUserQuestion'] }, 'dontAsk').reason).toBe('userInteractionDontAsk');
	});
});

describe('plan mode without the classifier (M#analyze-before-you-edit-with-plan-mode)', () => {
	it('reads and read-only commands run; other commands prompt unless an allow rule approves them', () => {
		expect(run(file('Read', 'src/fares.ts'), {}, 'plan').decision).toBe('allow');
		expect(run(sh('git log --oneline'), {}, 'plan').reason).toBe('readOnly');
		expect(run(sh('npm test'), {}, 'plan').decision).toBe('ask');
		expect(run(sh('npm test'), { allow: ['Bash(npm test)'] }, 'plan').decision).toBe('allow');
	});

	it('edits wait for you, even with an allow rule; protected paths prompt (M#protected-paths)', () => {
		expect(run(file('Edit', 'src/fares.ts'), { allow: ['Edit'] }, 'plan').reason).toBe('planEdit');
		expect(run(file('Edit', '.claude/settings.json'), {}, 'plan').reason).toBe('protectedPath');
	});
});

describe('critical paths (M#which-paths-are-critical, M#other-targets-that-count-as-critical-paths)', () => {
	const rm = { allow: ['Bash(rm *)'] };
	const critical = (command: string, e: Env = env) => run(sh(command), rm, 'default', e).reason;

	it('the root, top-level directories, home, the working directory and its parents', () => {
		for (const c of [
			'rm -rf /',
			'rm -rf /usr',
			'rm -rf ~',
			'rm -rf /home/you/sleeper',
			'rm -rf ..',
			'rm -rf .',
			'rm -rf *',
			'rmdir /data'
		])
			expect(critical(c), c).toBe('criticalPath');
		expect(critical('rm -rf build')).toBe('allowRule');
	});

	it('an additional directory and its parents count only for a glob under them', () => {
		expect(critical(`rm -rf ${shared}/*`, withShared)).toBe('criticalPath');
		expect(critical(`rm -rf ${shared}`, withShared)).toBe('allowRule');
	});

	it('variables, substitutions and globs before the last segment', () => {
		for (const c of [
			'rm -rf "$DIR"/*',
			'rm -rf "$1"/*',
			'rm -rf "$TMPDIR/mnt"',
			'rm -rf "$(pwd)"',
			'rm -rf logs/*/*'
		])
			expect(critical(c), c).toBe('criticalPath');
		// A guarded expansion passes the check (M#rewrite-a-flagged-command).
		expect(critical('rm -rf "${DIR:?}"/*')).toBe('allowRule');
	});

	it('nested commands and inline scripts (M#removals-inside-nested-commands-and-inline-scripts)', () => {
		const any = { allow: ['Bash'] };
		for (const c of ['(rm -rf ~)', 'echo "$(rm -rf ~)"', "bash -c 'rm -rf ~'"])
			expect(run(sh(c), any).reason, c).toBe('criticalPath');
	});

	it('per mode: asks, dontAsk denies, bypassPermissions asks; a deny rule still wins (M#critical-path-removals-in-each-permission-mode)', () => {
		expect(run(sh('rm -rf ~'), rm, 'acceptEdits').decision).toBe('ask');
		expect(run(sh('rm -rf ~'), rm, 'dontAsk').reason).toBe('criticalPathDontAsk');
		expect(run(sh('rm -rf ~'), {}, 'bypassPermissions').decision).toBe('ask');
		expect(run(sh('rm -rf ~'), { deny: ['Bash(rm *)'] }).decision).toBe('deny');
	});
});

describe('redirections and tee (P#redirections)', () => {
	const npm = { allow: ['Bash(npm test *)'] };

	it('a Bash allow rule allows the command, not the target', () => {
		expect(run(sh('npm test > test.log'), npm).reason).toBe('redirectTarget');
		expect(
			run(sh('npm test > test.log'), { ...npm, allow: [...npm.allow, 'Edit(./test.log)'] }).decision
		).toBe('allow');
		expect(run(sh('npm test > test.log'), npm, 'acceptEdits').decision).toBe('allow');
		expect(run(sh('npm test 2>/dev/null'), npm).decision).toBe('allow');
		expect(run(sh('npm test > test.log'), npm, 'dontAsk').decision).toBe('deny');
	});

	it('an Edit deny rule refuses the target; protected, `~` and outside targets prompt', () => {
		expect(run(sh('echo KEY=1 > .env'), { deny: ['Edit(./.env)'] }, 'acceptEdits').reason).toBe(
			'redirectDenied'
		);
		expect(run(sh('echo x >> .git/config'), {}, 'acceptEdits').decision).toBe('ask');
		expect(run(sh('ls > ~/out.txt'), {}, 'acceptEdits').decision).toBe('ask');
		expect(run(sh('ls > /tmp/out.txt'), {}, 'acceptEdits').decision).toBe('ask');
	});

	it('tee targets are checked the same way', () => {
		const rules = { allow: ['Bash(make)', 'Bash(tee *)'] };
		expect(run(sh('make | tee build.log'), rules).decision).toBe('ask');
		expect(run(sh('make | tee build.log'), rules, 'acceptEdits').decision).toBe('allow');
		expect(run(sh('make | tee /tmp/build.log'), rules, 'acceptEdits').decision).toBe('ask');
	});

	it('an input target outside the working directories needs a Read allow rule', () => {
		expect(run(sh('wc -l < data/routes.csv')).decision).toBe('allow');
		expect(run(sh('wc -l < /etc/hosts')).decision).toBe('ask');
		expect(run(sh('wc -l < /etc/hosts'), { allow: ['Read(//etc/**)'] }).decision).toBe('allow');
		expect(run(sh('wc -l < .env'), { deny: ['Read(./.env)'] }).reason).toBe('redirectDenied');
	});
});

describe('deny rules on the files Bash commands name (P#read-and-edit, the warning)', () => {
	const env_ = { deny: ['Read(./.env)'] };

	it('reach the files cat, head, tail and sed name, in every mode', () => {
		for (const command of ['cat .env', 'head -n 5 .env', 'tail .env', "sed -n '1p' .env"])
			for (const mode of ['default', 'bypassPermissions'] as Mode[])
				expect(run(sh(command), env_, mode), `${command} ${mode}`).toMatchObject({
					decision: 'deny',
					rule: { text: 'Read(./.env)' }
				});
		expect(run(sh('cat src/fares.ts'), env_).decision).toBe('allow');
	});

	it('an Edit deny rule reaches sed -i, not a plain sed', () => {
		const rules = { deny: ['Edit(./src/legacy/**)'] };
		expect(run(sh("sed -i 's/a/b/' src/legacy/tariff.cjs"), rules, 'acceptEdits').decision).toBe(
			'deny'
		);
		expect(run(sh("sed -n '1p' src/legacy/tariff.cjs"), rules)).toMatchObject({
			decision: 'ask',
			reason: 'prompt'
		});
	});

	it('miss a command that reads without naming the file ("grep -r pattern .")', () => {
		expect(run(sh('grep -r PAYMENT_API_KEY .'), env_).decision).toBe('allow');
	});
});

describe('`!` negations (P#special-characters-and-negation)', () => {
	it('carves later paths out of earlier rules in the same file', () => {
		const rules = { deny: ['Read(*.env)', 'Read(!sample.env)'] };
		expect(run(file('Read', 'config/sample.env'), rules).decision).toBe('allow');
		expect(run(file('Read', 'config/prod.env'), rules).decision).toBe('deny');
	});

	it('a `!` rule listed first carves nothing out', () => {
		expect(
			run(file('Read', 'sample.env'), { deny: ['Read(!sample.env)', 'Read(*.env)'] }).decision
		).toBe('deny');
	});

	it('only rules from the same source', () => {
		const rules = [
			...rulesOf({ deny: ['Read(./.env)'] }, 'managed'),
			...rulesOf({ deny: ['Read(!.env)'] }, 'project')
		];
		expect(decide(file('Read', '.env'), rules, 'default', env).decision).toBe('deny');
	});

	it('not an anchored rule, and not inside a directory blocked as a whole', () => {
		const home = { deny: ['Read(~/notes/**)', 'Read(!~/notes/public/**)'] };
		expect(run(file('Read', '/home/you/notes/public/a.md'), home).decision).toBe('deny');
		const dir = { deny: ['Read(secrets/**)', 'Read(!secrets/public/**)'] };
		expect(run(file('Read', 'secrets/public/fares.md'), dir).decision).toBe('deny');
	});
});

describe('more of the docs (P#webfetch, M#protected-paths, P#read-only-commands)', () => {
	it('a `*` inside a domain stays between two dots', () => {
		expect(domainMatches('domain:example.*', 'https://example.org/')).toBe(true);
		expect(domainMatches('domain:example.*', 'https://example.evil.com/')).toBe(false);
		expect(domainMatches('domain:*.example.com', 'https://a.b.example.com/')).toBe(true);
	});

	it('protected files and the exceptions inside .claude', () => {
		const home = env.home;
		for (const p of [
			'/r/.mcp.json',
			'/r/.claude.json',
			'/r/.devcontainer.json',
			'/r/.claude/settings.json'
		])
			expect(isProtected(p, home), p).toBe(true);
		for (const p of [
			'/r/.claude/worktrees/fix/src/a.ts',
			`${home}/.claude/plans/fares.md`,
			`${home}/.claude/projects/sleeper/memory/MEMORY.md`,
			'/r/.claude/agent-memory/reviewer/notes.md'
		])
			expect(isProtected(p, home), p).toBe(false);
		expect(isProtected(`${home}/.claude/projects/sleeper/memory/x.json`, home)).toBe(true);
	});

	it('`cd` into another directory with git prompts; `cd` with a read-only command does not', () => {
		expect(run(sh('cd src && ls')).reason).toBe('readOnly');
		expect(run(sh('cd src && git status')).decision).toBe('ask');
		expect(run(sh(`cd ${env.cwd} && git status`)).decision).toBe('allow');
	});

	it('commands longer than 10,000 characters always prompt', () => {
		expect(run(sh('echo ' + 'a'.repeat(10_000))).decision).toBe('ask');
	});
});
