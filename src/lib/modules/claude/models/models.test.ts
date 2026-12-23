// Pins what claude/models claims, through sim/models (play.ts).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveModel, sessionModel } from '#lib/sim/models/models.ts';
import { start, terminal, tries, whenToUse } from './examples.ts';
import { play } from './play.ts';

describe('claude/models', () => {
	it('nothing set: your account’s default, Opus 5.6, 1M window, compacting near 400K, medium effort', () => {
		const p = play(start);
		expect(p.run).toMatchObject({ model: 'claude-opus-5-6', from: 'account' });
		expect(p.window).toBe(1_000_000);
		expect(p.compact).toMatchObject({ window: 400_000, source: 'auto' });
		expect(p.effort).toEqual({ level: 'medium', from: 'model' });
		expect(p.thinkingOff).toBe(false);
		expect(p.unknown).toBe(false);
	});

	it('/model beats --model, which beats ANTHROPIC_MODEL, which beats the setting', () => {
		const all = {
			account: 'subscription' as const,
			slash: 'haiku',
			flag: 'sonnet',
			env: 'fable',
			setting: 'opus'
		};
		expect(sessionModel(all).from).toBe('slash');
		expect(sessionModel({ ...all, slash: undefined }).from).toBe('flag');
		expect(sessionModel({ ...all, slash: undefined, flag: undefined }).from).toBe('env');
		expect(sessionModel({ ...all, slash: undefined, flag: undefined, env: undefined }).from).toBe(
			'setting'
		);
	});

	it('4.6 has 200K without [1m]', () => {
		expect(play({ ...start, flag: 'claude-sonnet-4-6' }).window).toBe(200_000);
		expect(play({ ...start, flag: 'claude-sonnet-4-6[1m]' }).window).toBe(1_000_000);
	});

	it('try: haiku in settings, --model sonnet: the flag wins', () => {
		expect(play(tries.flagOverSetting).run).toMatchObject({
			model: 'claude-sonnet-5-6',
			from: 'flag'
		});
	});

	it('try: claude-opus-4-6 with --effort xhigh runs at high and compacts at its 200K window', () => {
		const p = play(tries.opus46);
		expect(p.effort).toEqual({ level: 'high', asked: 'xhigh', from: 'flag' });
		expect(p.compact).toMatchObject({ window: 200_000, source: 'modelLimit' });
		expect(p.thinkingOff).toBe(true);
	});

	it('try: opusplan plans on Opus 5.6 and edits on Sonnet 5.6', () => {
		expect(play(tries.opusplan).run).toMatchObject({
			model: 'claude-sonnet-5-6',
			planModel: 'claude-opus-5-6'
		});
	});

	it('try: Enterprise with nothing set gets Opus 5.5', () => {
		expect(play(tries.enterprise).run).toMatchObject({ model: 'claude-opus-5-5', from: 'account' });
	});

	it('a typo is flagged; CLAUDE_CODE_DISABLE_1M_CONTEXT holds the window at 200K', () => {
		expect(play({ ...start, flag: 'sonet' }).unknown).toBe(true);
		expect(play({ ...start, disable1M: true }).window).toBe(200_000);
	});

	it('the when-to-use table covers the four family aliases', () => {
		expect(whenToUse.map((w) => resolveModel(w.alias).model)).toEqual([
			'claude-opus-5-6',
			'claude-sonnet-5-6',
			'claude-haiku-5-5',
			'claude-fable-5-2'
		]);
	});

	it('terminal task: --model sonnet runs Sonnet 5.6 at medium effort', () => {
		for (const lang of ['en', 'de'])
			expect(readFileSync(resolve(import.meta.dirname, `content.${lang}.md`), 'utf8')).toContain(
				`start="${terminal.start}"`
			);
		const p = play({ ...start, flag: 'sonnet' });
		expect(p.model).toBe('claude-sonnet-5-6');
		expect(p.effort.level).toBe('medium');
	});
});
