// Pins what skills/output-styles claims, through sim/styles (play.ts).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { start, STYLE_PATH, styleFile, tries } from './examples.ts';
import { play } from './play.ts';

const repo = resolve(import.meta.dirname, '../../../../../starter/sleeper');
const base = { file: styleFile, ...start };

describe('skills/output-styles', () => {
	it('the lesson’s file is the starter’s', () => {
		expect(readFileSync(resolve(repo, STYLE_PATH), 'utf8')).toBe(styleFile);
	});

	it('/output-style timetable picks Timetable and saves it to settings.local.json; the list ends with it', () => {
		const p = play(base);
		expect(p.listed).toEqual([
			'default',
			'Proactive',
			'Concise',
			'Explanatory',
			'Learning',
			'Timetable'
		]);
		expect(p.picked).toMatchObject({
			unknown: false,
			style: { name: 'Timetable', keepCodingInstructions: true },
			saves: { file: '.claude/settings.local.json', outputStyle: 'Timetable' }
		});
		expect(p.custom.unknown).toEqual([]);
	});

	it('picked at the start: the instructions are in the system prompt; on claude-opus-5-5 it is the shorter one', () => {
		const p = play(base);
		expect(p.where).toBe('systemPrompt');
		expect(p.prompt).toMatchObject({
			kind: 'short',
			kindWhy: 'model',
			coding: false,
			codingWhy: 'shortPrompt'
		});
		expect(p.instructions).toMatch(/^Start every response with a Markdown table/);
		expect(p.instructionTokens).toBeGreaterThan(0);
		expect(play({ ...base, simple: '0' }).prompt).toMatchObject({
			kind: 'full',
			kindWhy: 'env',
			codingWhy: 'kept'
		});
	});

	it('try: without keep-coding-instructions nothing changes on claude-opus-5-5; claude-sonnet-4-6 drops the section', () => {
		const opus = (file: string) => play({ ...base, file }).prompt;
		expect(opus(tries.noKeep)).toEqual(opus(styleFile));
		const sonnet = (file: string) =>
			play({ ...base, file, model: 'claude-sonnet-4-6' as const }).prompt;
		expect(sonnet(styleFile)).toMatchObject({ kind: 'full', coding: true, codingWhy: 'kept' });
		expect(sonnet(tries.noKeep)).toMatchObject({
			kind: 'full',
			coding: false,
			codingWhy: 'dropped'
		});
	});

	it('try: the setting needs Timetable; timetable leaves Default, the command finds it', () => {
		const setting = play({ ...base, how: 'setting' as const });
		expect(setting.picked).toMatchObject({ unknown: true, style: { name: 'default' } });
		expect(setting.adds).toBe(false);
		expect(play({ ...base, how: 'setting' as const, value: 'Timetable' }).style.name).toBe(
			'Timetable'
		);
	});

	it('try: switched mid-session the style is a message; the system prompt stays as the session started', () => {
		const p = play({ ...base, when: 'switch' as const, model: 'claude-sonnet-4-6' as const });
		expect(p.where).toBe('message');
		expect(p.prompt).toMatchObject({
			kind: 'full',
			coding: true,
			codingWhy: 'builtIn',
			styleInstructions: false
		});
	});

	it('try: your conversation and a fork follow it; fare-reviewer (a subagent) doesn’t', () => {
		expect(play(base).follows).toEqual([
			{ reader: 'main', yes: true },
			{ reader: 'fork', yes: true },
			{ reader: 'subagent', yes: false }
		]);
	});

	it('terminal task: the starter’s routes are NT401, NT415 and NT432', () => {
		const routes = readFileSync(resolve(repo, 'src/routes.ts'), 'utf8');
		for (const id of ['NT401', 'NT415', 'NT432']) expect(routes).toContain(`id: '${id}'`);
	});
});
