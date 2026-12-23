// sim/agents against the docs' own statements and examples (sub-agents).

import { describe, expect, it } from 'vitest';
import { builtins, parseAgentFile, parseAgentsFlag, readYaml, resolveAgents } from './define.ts';
import { subagentMode } from './mode.ts';
import { subagentModel } from './model.ts';
import { mainCost, subagentStartup } from './startup.ts';
import { toolPool } from './tools.ts';

const file = (front: string, body = 'You are a reviewer.') => `---\n${front}\n---\n\n${body}\n`;
const def = (front: string, source: 'project' | 'user' | 'managed' = 'project') => {
	const p = parseAgentFile(file(front), source, `${source}/x.md`);
	if (!p.ok) throw new Error(p.reason);
	return p.def;
};
const builtin = (name: string) => builtins.find((b) => b.name === name)!;

describe('agent files (#write-subagent-files, #frontmatter-reference)', () => {
	it('reads the docs’ code-reviewer example', () => {
		const d = def(
			'name: code-reviewer\ndescription: Reviews code for quality and best practices\ntools: Read, Glob, Grep\nmodel: sonnet'
		);
		expect(d).toMatchObject({
			name: 'code-reviewer',
			tools: ['Read', 'Glob', 'Grep'],
			model: 'sonnet',
			unknown: []
		});
		expect(d.prompt).toBe('You are a reviewer.');
	});

	it('takes tools as a YAML list too', () => {
		expect(def('name: a\ndescription: b\ntools:\n  - Read\n  - Bash').tools).toEqual([
			'Read',
			'Bash'
		]);
	});

	it('ignores an unknown field, such as a misspelled one, without an error', () => {
		expect(def('name: a\ndescription: b\ndisallowed-tools: Write').unknown).toEqual([
			'disallowed-tools'
		]);
	});

	it('reads past a hooks map and the experimental map', () => {
		const d = def(
			'name: repo-auditor\ndescription: Audits\nexperimental:\n  cacheTtl: 1h\nhooks:\n  PreToolUse:\n    - matcher: Bash'
		);
		expect(d.unknown).toEqual([]);
	});

	it('skips files as #subagent-files-claude-code-skips lists', () => {
		const skip = (text: string) => {
			const p = parseAgentFile(text, 'project', 'x.md');
			return p.ok ? 'ok' : p.reason;
		};
		expect(skip('# Notes about our agents\n')).toBe('noFrontmatter');
		expect(skip('\n---\nname: a\ndescription: b\n---\n')).toBe('noFrontmatter');
		expect(skip(file('description: b'))).toBe('noName');
		expect(skip(file('name: -a\ndescription: b'))).toBe('badName');
		expect(skip(file('name: my:agent\ndescription: b'))).toBe('badName');
		expect(skip(file(`name: ${'a'.repeat(257)}\ndescription: b`))).toBe('badName');
		expect(skip(file('name: a'))).toBe('noDescription');
		expect(skip(file('name: a\ndescription: "unclosed'))).toBe('yamlError');
		expect(skip(file('name: a\n\tdescription: b'))).toBe('yamlError');
	});

	it('reads the --agents JSON and ignores color and experimental there', () => {
		const [p] = parseAgentsFlag(
			'{"code-reviewer": {"description": "Expert code reviewer.", "prompt": "You are a senior code reviewer.", "tools": ["Read", "Grep", "Glob", "Bash"], "model": "sonnet", "color": "red"}}'
		);
		expect(p.ok && p.def).toMatchObject({
			source: 'cli',
			tools: ['Read', 'Grep', 'Glob', 'Bash'],
			ignored: ['color'],
			unknown: []
		});
	});

	it('readYaml: numbers and booleans', () => {
		expect(readYaml('maxTurns: 5\nbackground: true')).toEqual({ maxTurns: 5, background: true });
	});
});

describe('scope (#choose-the-subagent-scope)', () => {
	it('the higher-priority location wins; built-ins come last', () => {
		const user = parseAgentFile(
			file('name: reviewer\ndescription: user one'),
			'user',
			'~/.claude/agents/reviewer.md'
		);
		const project = parseAgentFile(
			file('name: reviewer\ndescription: project one'),
			'project',
			'.claude/agents/reviewer.md'
		);
		const cli = parseAgentsFlag('{"reviewer": {"description": "cli one"}}');
		const r = resolveAgents([user, project, ...cli]);
		expect(r.agents.get('reviewer')!.source).toBe('cli');
		expect(r.shadowed.map((s) => s.def.source).sort()).toEqual(['project', 'user']);
		const explore = parseAgentFile(
			file('name: Explore\ndescription: cheaper\nmodel: haiku'),
			'user',
			'e.md'
		);
		expect(resolveAgents([explore]).agents.get('Explore')!.model).toBe('haiku');
	});
});

describe('tools (#available-tools, #restrict-which-tools-a-subagent-can-use)', () => {
	it('every subagent loses AskUserQuestion, EnterPlanMode and ExitPlanMode (unless plan)', () => {
		const p = toolPool(def('name: a\ndescription: b'));
		expect(p.tools).not.toContain('AskUserQuestion');
		expect(p.tools).not.toContain('ExitPlanMode');
		expect(toolPool(def('name: a\ndescription: b\npermissionMode: plan')).tools).toContain(
			'ExitPlanMode'
		);
	});

	it('even when the tools field lists them', () => {
		const p = toolPool(def('name: a\ndescription: b\ntools: Read, AskUserQuestion'));
		expect(p.tools).toEqual(['Read']);
		expect(p.unresolved).toEqual(['AskUserQuestion']);
	});

	it('a background subagent keeps the listed built-ins and every MCP tool, nothing else', () => {
		const fg = toolPool(def('name: a\ndescription: b'));
		const bg = toolPool(def('name: a\ndescription: b'), { background: true });
		expect(fg.tools).toContain('CronCreate');
		expect(bg.tools).not.toContain('CronCreate');
		expect(bg.tools).toContain('mcp__tickets__search');
		expect(bg.tools).toContain('Edit');
		expect(bg.removed.find((r) => r.tool === 'CronCreate')!.by).toBe('background');
	});

	it('Explore and Plan have no Edit, Write or NotebookEdit; general-purpose has everything', () => {
		for (const n of ['Explore', 'Plan']) {
			const p = toolPool(builtin(n));
			for (const t of ['Edit', 'Write', 'NotebookEdit']) expect(p.tools).not.toContain(t);
			expect(p.tools).toContain('Bash');
		}
		expect(toolPool(builtin('general-purpose')).tools).toContain('Edit');
	});

	it('safe-researcher: tools Read, Grep, Glob, Bash (it can still change files through Bash)', () => {
		expect(
			toolPool(def('name: safe-researcher\ndescription: r\ntools: Read, Grep, Glob, Bash')).tools
		).toEqual(['Bash', 'Glob', 'Grep', 'Read']);
	});

	it('no-writes: disallowedTools Write, Edit keeps Bash, MCP tools and the rest', () => {
		const p = toolPool(def('name: no-writes\ndescription: r\ndisallowedTools: Write, Edit'));
		expect(p.tools).not.toContain('Edit');
		expect(p.tools).not.toContain('Write');
		expect(p.tools).toContain('Bash');
		expect(p.tools).toContain('mcp__tickets__search');
	});

	it('disallowedTools first, then tools; a tool in both is removed', () => {
		const p = toolPool(def('name: a\ndescription: b\ntools: Read, Bash\ndisallowedTools: Bash'));
		expect(p.tools).toEqual(['Read']);
		expect(p.unresolved).toEqual(['Bash']);
	});

	it('a disallowedTools entry with a specifier removes the whole tool', () => {
		const p = toolPool(def('name: a\ndescription: b\ndisallowedTools: Bash(git push *)'));
		expect(p.tools).not.toContain('Bash');
	});

	it('MCP entries: a whole server in tools, a server or all MCP in disallowedTools', () => {
		expect(toolPool(def('name: a\ndescription: b\ntools: Read, mcp__tickets__*')).tools).toEqual([
			'Read',
			'mcp__tickets__search',
			'mcp__tickets__comment'
		]);
		for (const e of ['mcp__tickets', 'mcp__tickets__*', 'mcp__*'])
			expect(
				toolPool(def(`name: a\ndescription: b\ndisallowedTools: ${e}`)).tools.some((t) =>
					t.startsWith('mcp__')
				),
				e
			).toBe(false);
	});

	it('nothing in tools resolves: zero tools, the subagent doesn’t launch', () => {
		const p = toolPool(def('name: a\ndescription: b\ntools: Raed, Gerp'));
		expect(p).toMatchObject({ tools: [], zeroTools: true, unresolved: ['Raed', 'Gerp'] });
	});
});

describe('permission mode (#permission-modes)', () => {
	it('unset: inherits the main mode', () => {
		expect(subagentMode('default', undefined)).toEqual({ mode: 'default', from: 'inherited' });
	});
	it('main in bypassPermissions, acceptEdits or auto: the main mode, the field ignored', () => {
		for (const m of ['bypassPermissions', 'acceptEdits', 'auto'] as const)
			expect(subagentMode(m, 'plan')).toEqual({ mode: m, from: 'mainWins' });
	});
	it('main in plan: plan, whatever is set', () => {
		expect(subagentMode('plan', 'acceptEdits')).toEqual({ mode: 'plan', from: 'planStays' });
	});
	it('main in default or dontAsk: the field applies, except bypassPermissions and unavailable auto', () => {
		expect(subagentMode('default', 'acceptEdits').mode).toBe('acceptEdits');
		expect(subagentMode('dontAsk', 'plan').mode).toBe('plan');
		expect(subagentMode('default', 'manual')).toEqual({ mode: 'default', from: 'own' });
		expect(subagentMode('default', 'bypassPermissions')).toEqual({
			mode: 'default',
			from: 'bypassRefused'
		});
		expect(subagentMode('default', 'auto')).toEqual({ mode: 'default', from: 'autoUnavailable' });
		expect(subagentMode('default', 'auto', true).mode).toBe('auto');
	});
});

describe('model (#choose-a-model)', () => {
	const parent = 'claude-opus-5-5';
	it('the order: parameter, definition, env, parent', () => {
		expect(
			subagentModel({ parent, parameter: 'haiku', definition: 'sonnet', env: 'sonnet' })
		).toEqual({
			model: 'claude-haiku-5-5',
			from: 'parameter'
		});
		expect(subagentModel({ parent, definition: 'sonnet', env: 'haiku' }).from).toBe('definition');
		expect(subagentModel({ parent, env: 'haiku' })).toEqual({
			model: 'claude-haiku-5-5',
			from: 'env'
		});
		expect(subagentModel({ parent })).toEqual({ model: parent, from: 'parent' });
	});
	it('inherit means the parent’s model; the env var alone doesn’t move Explore and Plan', () => {
		expect(subagentModel({ parent, definition: 'inherit', env: 'haiku' }).model).toBe(parent);
		expect(subagentModel({ parent, env: 'haiku', builtinExplorePlan: true }).model).toBe(parent);
	});
	it('a family alias runs on the parent’s version when the family matches', () => {
		expect(subagentModel({ parent: 'claude-opus-4-6', definition: 'opus' }).model).toBe(
			'claude-opus-4-6'
		);
		expect(subagentModel({ parent: 'claude-opus-4-6', definition: 'sonnet' }).model).toBe(
			'claude-sonnet-5-6'
		);
	});
});

describe('startup context (#what-loads-at-startup)', () => {
	const input = { systemTokens: 3000, taskTokens: 400, claudeMdTokens: 900, gitStatusTokens: 300 };
	it('Explore and Plan start without CLAUDE.md and git status', () => {
		const s = subagentStartup(builtin('Explore'), input);
		expect(s.items.map((i) => i.label)).toEqual(['system', 'task']);
		expect(s.leftOut).toEqual(['claudeMdBuiltin', 'gitStatusBuiltin']);
	});
	it('general-purpose and custom agents load CLAUDE.md and git status; omitClaudeMd drops CLAUDE.md', () => {
		expect(subagentStartup(builtin('general-purpose'), input).items.map((i) => i.label)).toEqual([
			'system',
			'task',
			'CLAUDE.md',
			'git status'
		]);
		const omit = subagentStartup(def('name: a\ndescription: b\nomitClaudeMd: true'), input);
		expect(omit.leftOut).toEqual(['claudeMdOmitted']);
	});
	it('the skills field preloads full skills; built-ins preload none', () => {
		const d = def('name: a\ndescription: b\nskills: fares-style');
		const s = subagentStartup(d, { ...input, skills: { 'fares-style': 1200 } });
		expect(s.items.at(-1)).toMatchObject({ label: 'skill fares-style', tokens: 1200 });
	});
	it('delegating costs the main conversation the task and the report, not the outputs', () => {
		const work = { outputs: [40_000, 30_000], calls: 2, callTokens: 100 };
		expect(mainCost(work)).toBe(70_200);
		expect(mainCost(work, { taskTokens: 300, reportTokens: 800 })).toBe(1_100);
	});
});
