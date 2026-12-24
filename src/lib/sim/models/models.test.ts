// Pins sim/models to model-config. Opus and Sonnet 5.6 need Claude Code v2.1.354, newer than
// CC_VERSION: these tests follow the docs.

import { describe, expect, it } from 'vitest';
import { compactWindow } from '#lib/sim/context/budget.ts';
import {
	contextWindow,
	defaultEffort,
	effortLevels,
	resolveModel,
	sessionEffort,
	sessionModel,
	settingsEffort,
	thinkingCanBeOff
} from './models.ts';

describe('#model-aliases (Anthropic API)', () => {
	it('opus, best, sonnet, haiku, fable', () => {
		expect(resolveModel('opus').model).toBe('claude-opus-5-6');
		expect(resolveModel('best').model).toBe('claude-opus-5-6');
		expect(resolveModel('sonnet').model).toBe('claude-sonnet-5-6');
		expect(resolveModel('haiku').model).toBe('claude-haiku-5-5');
		expect(resolveModel('fable').model).toBe('claude-fable-5-2');
	});

	it('a full name pins the version', () => {
		expect(resolveModel('claude-opus-5-5').model).toBe('claude-opus-5-5');
	});

	it('opusplan plans on opus and runs on sonnet', () => {
		expect(resolveModel('opusplan')).toEqual({
			model: 'claude-sonnet-5-6',
			planModel: 'claude-opus-5-6'
		});
	});

	it('[1m] has no effect on a model with a native 1M window; on 4.6 it selects the 1M variant', () => {
		expect(resolveModel('opus[1m]')).toEqual({ model: 'claude-opus-5-6', suffixIgnored: true });
		expect(resolveModel('claude-sonnet-4-6[1m]').model).toBe('claude-sonnet-4-6[1m]');
	});
});

describe('#default-model-setting', () => {
	it('subscriptions and the API → Opus 5.6; Enterprise → Opus 5.5; a setup-token on CI → Sonnet 5.6', () => {
		expect(sessionModel({ account: 'subscription' })).toMatchObject({
			model: 'claude-opus-5-6',
			from: 'account'
		});
		expect(sessionModel({ account: 'enterprise' }).model).toBe('claude-opus-5-5');
		expect(sessionModel({ account: 'ciToken' }).model).toBe('claude-sonnet-5-6');
	});
});

describe('#setting-your-model: /model > --model > ANTHROPIC_MODEL > settings > ANTHROPIC_DEFAULT_MODEL', () => {
	const all = {
		slash: 'haiku',
		flag: 'sonnet',
		env: 'fable',
		setting: 'claude-opus-5-5',
		defaultEnv: 'opus',
		account: 'subscription' as const
	};

	it('each source beats the ones below it', () => {
		expect(sessionModel(all)).toMatchObject({ from: 'slash', model: 'claude-haiku-5-5' });
		expect(sessionModel({ ...all, slash: undefined })).toMatchObject({ from: 'flag' });
		expect(sessionModel({ ...all, slash: undefined, flag: undefined })).toMatchObject({
			from: 'env'
		});
		expect(
			sessionModel({ ...all, slash: undefined, flag: undefined, env: undefined })
		).toMatchObject({ from: 'setting', model: 'claude-opus-5-5' });
		expect(sessionModel({ defaultEnv: 'sonnet', account: 'subscription' })).toMatchObject({
			from: 'defaultEnv',
			model: 'claude-sonnet-5-6'
		});
	});

	it('ANTHROPIC_DEFAULT_MODEL is ignored when it is default, inherit, opusplan or haiku', () => {
		for (const v of ['default', 'inherit', 'opusplan', 'haiku'])
			expect(sessionModel({ defaultEnv: v, account: 'subscription' }).from, v).toBe('account');
	});

	it('`/model default` reverts to the account default', () => {
		expect(sessionModel({ slash: 'default', flag: 'haiku', account: 'enterprise' })).toMatchObject({
			from: 'slash',
			model: 'claude-opus-5-5'
		});
	});
});

describe('#extended-context and compaction', () => {
	it('native 1M: Fable, Sonnet 5+, Haiku 5.5, Opus 4.7+; 4.6 only with [1m]; others 200K', () => {
		for (const m of [
			'claude-fable-5-2',
			'claude-sonnet-5',
			'claude-haiku-5-5',
			'claude-opus-4-7',
			'claude-opus-5-6'
		])
			expect(contextWindow(m), m).toBe(1_000_000);
		expect(contextWindow('claude-opus-4-6')).toBe(200_000);
		expect(contextWindow('claude-opus-4-6[1m]')).toBe(1_000_000);
		expect(contextWindow('claude-haiku-4-5')).toBe(200_000);
	});

	it('CLAUDE_CODE_DISABLE_1M_CONTEXT holds every model at 200K', () => {
		expect(contextWindow('claude-opus-5-6', true)).toBe(200_000);
		expect(contextWindow('claude-sonnet-4-6[1m]', true)).toBe(200_000);
	});

	it('sim/context compacts the 5.6 models near 400K and 4.6 at 200K', () => {
		expect(compactWindow({ model: 'claude-opus-5-6' })).toMatchObject({
			window: 400_000,
			source: 'auto'
		});
		expect(compactWindow({ model: 'claude-sonnet-4-6' })).toMatchObject({
			window: 200_000,
			source: 'modelLimit'
		});
	});
});

describe('#adjust-effort-level', () => {
	it('levels per model; models outside the table take none', () => {
		expect(effortLevels('claude-opus-5-6')).toEqual(['low', 'medium', 'high', 'xhigh', 'max']);
		expect(effortLevels('claude-fable-5-2')).toHaveLength(5);
		expect(effortLevels('claude-opus-4-6')).toEqual(['low', 'medium', 'high', 'max']);
		expect(effortLevels('claude-haiku-4-5')).toEqual([]);
	});

	it('defaults: medium on Fable 5.2, Opus/Sonnet 5.5+ and Haiku 5.5; xhigh on Opus 4.7; high on the rest', () => {
		for (const m of [
			'claude-fable-5-2',
			'claude-opus-5-5',
			'claude-opus-5-6',
			'claude-sonnet-5-6',
			'claude-haiku-5-5'
		])
			expect(defaultEffort(m), m).toBe('medium');
		expect(defaultEffort('claude-opus-4-7')).toBe('xhigh');
		expect(defaultEffort('claude-opus-4-6')).toBe('high');
		expect(defaultEffort('claude-fable-5-1')).toBe('high');
		expect(defaultEffort('claude-haiku-4-5')).toBeUndefined();
	});

	it('the docs’ example: xhigh runs as high on Opus 4.6', () => {
		expect(sessionEffort('claude-opus-4-6', { flag: 'xhigh' })).toEqual({
			level: 'high',
			asked: 'xhigh',
			from: 'flag'
		});
	});

	it('order: CLAUDE_CODE_EFFORT_LEVEL > in the session > --effort > settings > the model’s default', () => {
		const all = { env: 'low', session: 'medium', flag: 'high', setting: 'xhigh' } as const;
		const m = 'claude-opus-5-6';
		expect(sessionEffort(m, all).from).toBe('env');
		expect(sessionEffort(m, { ...all, env: undefined }).from).toBe('session');
		expect(sessionEffort(m, { flag: 'high', setting: 'xhigh' }).from).toBe('flag');
		expect(sessionEffort(m, { setting: 'xhigh' })).toEqual({ level: 'xhigh', from: 'setting' });
		expect(sessionEffort(m, {})).toEqual({ level: 'medium', from: 'model' });
	});
});

describe('#where-you-cant-turn-thinking-off', () => {
	it('Opus 5.5+, Sonnet 5.5+, Haiku 5.5 and Fable can’t; claude-opus-5, claude-sonnet-5, claude-haiku-4-5 can', () => {
		for (const m of [
			'claude-opus-5-6',
			'claude-sonnet-5-5',
			'claude-haiku-5-5',
			'claude-fable-5-2'
		])
			expect(thinkingCanBeOff(m), m).toBe(false);
		for (const m of ['claude-opus-5', 'claude-sonnet-5', 'claude-haiku-4-5'])
			expect(thinkingCanBeOff(m), m).toBe(true);
	});
});

describe('settings-reference#effortlevel and #modelsettings', () => {
	it('a top-level effortLevel in the user file is ignored for Opus 5.5 and newer', () => {
		const user = { effortLevel: 'high' };
		expect(settingsEffort('claude-opus-5-6', { user })).toEqual({ userIgnored: true });
		expect(settingsEffort('claude-sonnet-5-5', { user })).toEqual({ userIgnored: true });
		expect(settingsEffort('claude-fable-5-2', { user })).toEqual({ userIgnored: true });
		expect(settingsEffort('claude-opus-4-7', { user })).toEqual({
			level: 'high',
			source: 'user',
			key: 'effortLevel'
		});
	});

	it('project, local and managed files set it for every model', () => {
		for (const source of ['project', 'local', 'managed'] as const)
			expect(settingsEffort('claude-opus-5-6', { [source]: { effortLevel: 'high' } }).level).toBe(
				'high'
			);
	});

	it('the docs example: Opus 5.5 keeps high, other models their own level', () => {
		const user = { modelSettings: { 'claude-opus-5-5': { effortLevel: 'high' } } };
		expect(settingsEffort('claude-opus-5-5', { user })).toEqual({
			level: 'high',
			source: 'user',
			key: 'modelSettings'
		});
		expect(settingsEffort('claude-sonnet-5-6', { user })).toEqual({});
	});

	it('modelSettings beats effortLevel in the same file; a higher file beats a saved level', () => {
		const project = {
			effortLevel: 'low',
			modelSettings: { 'claude-sonnet-5-6': { effortLevel: 'xhigh' } }
		};
		expect(settingsEffort('claude-sonnet-5-6', { project }).level).toBe('xhigh');
		expect(settingsEffort('claude-opus-5-6', { project }).level).toBe('low');
		const managed = { effortLevel: 'medium' };
		const user = { modelSettings: { 'claude-opus-5-6': { effortLevel: 'high' } } };
		expect(settingsEffort('claude-opus-5-6', { managed, user })).toMatchObject({
			level: 'medium',
			source: 'managed'
		});
	});

	it('max is not accepted in settings', () => {
		expect(settingsEffort('claude-opus-5-6', { project: { effortLevel: 'max' } })).toEqual({});
	});

	it('the level feeds sessionEffort; --effort still beats it', () => {
		const level = settingsEffort('claude-opus-5-6', { project: { effortLevel: 'high' } }).level;
		expect(sessionEffort('claude-opus-5-6', { setting: level })).toEqual({
			level: 'high',
			from: 'setting'
		});
		expect(sessionEffort('claude-opus-5-6', { setting: level, flag: 'low' }).level).toBe('low');
	});
});
