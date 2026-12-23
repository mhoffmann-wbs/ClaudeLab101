// Pins what subagents/custom claims, through sim/agents (play.ts).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectFile, PROJECT_PATH, tries } from './examples.ts';
import { play } from './play.ts';

const base = { project: projectFile, withUser: false, main: 'default' as const, background: true };

describe('subagents/custom', () => {
	it('the lesson’s file is the starter’s', () => {
		const disk = resolve(import.meta.dirname, '../../../../../starter/sleeper', PROJECT_PATH);
		expect(readFileSync(disk, 'utf8')).toBe(projectFile);
	});

	it('the starter file: Read, Grep, Glob, Bash on Sonnet, in plan mode under a default session', () => {
		const p = play(base);
		expect(p.def!.source).toBe('project');
		expect(p.pool!.tools).toEqual(['Bash', 'Glob', 'Grep', 'Read']);
		expect(p.pool!.removed.find((r) => r.tool === 'Edit')!.by).toBe('notListed');
		expect(p.model).toEqual({ model: 'claude-sonnet-5-6', from: 'definition' });
		expect(p.mode).toEqual({ mode: 'plan', from: 'own' });
	});

	it('AskUserQuestion goes from every subagent; ExitPlanMode would stay with plan, but tools doesn’t list it', () => {
		const p = play(base);
		expect(p.pool!.removed.find((r) => r.tool === 'ExitPlanMode')!.by).toBe('notListed');
		expect(p.pool!.removed.find((r) => r.tool === 'AskUserQuestion')!.by).toBe('everySubagent');
	});

	it('the project file beats a user file with the same name', () => {
		const p = play({ ...base, withUser: true });
		expect(p.def!.source).toBe('project');
		expect(p.registry.shadowed.map((s) => s.def.source)).toEqual(['user']);
	});

	it('try 1: a misspelled disallowed-tools is ignored, Bash stays', () => {
		const p = play({ ...base, project: tries.misspelled });
		expect(p.def!.unknown).toEqual(['disallowed-tools']);
		expect(p.pool!.tools).toContain('Bash');
	});

	it('try 2: under an acceptEdits session the reviewer runs in acceptEdits; under plan, in plan', () => {
		expect(play({ ...base, main: 'acceptEdits' }).mode).toEqual({
			mode: 'acceptEdits',
			from: 'mainWins'
		});
		expect(play({ ...base, main: 'plan' }).mode).toEqual({ mode: 'plan', from: 'planStays' });
	});

	it('try 3: without a description the project file is skipped, and the user file takes over', () => {
		const alone = play({ ...base, project: tries.noDescription });
		expect(alone.def).toBeUndefined();
		expect(alone.registry.skipped).toEqual([{ origin: PROJECT_PATH, reason: 'noDescription' }]);
		const withUser = play({ ...base, project: tries.noDescription, withUser: true });
		expect(withUser.def!.source).toBe('user');
		expect(withUser.model!.model).toBe('claude-haiku-5-5');
	});

	it('without tools it inherits the pool; in the background it loses CronCreate, in the foreground not', () => {
		const bg = play({ ...base, project: tries.noTools });
		expect(bg.pool!.tools).toContain('Edit');
		expect(bg.pool!.tools).toContain('mcp__tickets__search');
		expect(bg.pool!.removed.find((r) => r.tool === 'CronCreate')!.by).toBe('background');
		expect(play({ ...base, project: tries.noTools, background: false }).pool!.tools).toContain(
			'CronCreate'
		);
	});
});
