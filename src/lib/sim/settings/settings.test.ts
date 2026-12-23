// sim/settings against the docs' own examples. Anchors: settings#…, permissions#…, settings-reference#….

import { describe, expect, it } from 'vitest';
import { decide } from '../permissions/decide.ts';
import type { Env } from '../permissions/types.ts';
import { permissionRules, resolveSettings, sessionEnv, valueAt } from './resolve.ts';

const j = (v: unknown) => JSON.stringify(v);
const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

describe('precedence (settings#precedence-examples)', () => {
	const user = j({ spinnerTipsEnabled: false });

	it('team settings override personal settings', () => {
		const r = resolveSettings({ user, project: j({ spinnerTipsEnabled: true }) });
		expect(valueAt(r, 'spinnerTipsEnabled')).toBe(true);
		expect(r.from.spinnerTipsEnabled).toBe('project');
		expect(r.overridden).toEqual([
			{ source: 'user', path: 'spinnerTipsEnabled', value: false, by: 'project' }
		]);
	});

	it('project local sits above shared project', () => {
		const r = resolveSettings({
			user,
			project: j({ spinnerTipsEnabled: true }),
			local: j({ spinnerTipsEnabled: false })
		});
		expect(valueAt(r, 'spinnerTipsEnabled')).toBe(false);
		expect(r.from.spinnerTipsEnabled).toBe('local');
	});

	it('the command line overrides your files, managed overrides everything', () => {
		const cli = resolveSettings({ user, local: user, cli: j({ spinnerTipsEnabled: true }) });
		expect([valueAt(cli, 'spinnerTipsEnabled'), cli.from.spinnerTipsEnabled]).toEqual([
			true,
			'cli'
		]);
		const managed = resolveSettings({
			user,
			cli: j({ spinnerTipsEnabled: false }),
			managed: j({ spinnerTipsEnabled: true })
		});
		expect(managed.from.spinnerTipsEnabled).toBe('managed');
	});

	it('a local model overrides the committed one (settings#keep-personal-settings-out-of-a-repository)', () => {
		const r = resolveSettings({
			project: j({ model: 'claude-sonnet-5' }),
			local: j({ model: 'claude-opus-5-5' })
		});
		expect(valueAt(r, 'model')).toBe('claude-opus-5-5');
	});

	it('objects merge key by key: env per variable (settings-reference#env)', () => {
		const r = resolveSettings({
			user: j({ env: { SLEEPER_REGION: 'eu', DEBUG: '0' } }),
			project: j({ env: { DEBUG: '1' } })
		});
		expect(valueAt(r, 'env')).toEqual({ SLEEPER_REGION: 'eu', DEBUG: '1' });
		expect([r.from['env.SLEEPER_REGION'], r.from['env.DEBUG']]).toEqual(['user', 'project']);
	});
});

describe('lists (settings#lists-merge-instead-of-overriding)', () => {
	it('permission lists combine, each entry keeps its level', () => {
		const r = resolveSettings({
			user: j({ permissions: { allow: ['Bash(git status)'] } }),
			project: j({ permissions: { allow: ['Bash(npm run *)'] } })
		});
		expect(valueAt(r, 'permissions.allow')).toEqual(['Bash(npm run *)', 'Bash(git status)']);
		expect(r.entriesFrom['permissions.allow']).toEqual(['project', 'user']);
		expect(r.overridden).toEqual([]);
	});

	it('fallbackModel is taken whole from the highest file (settings-reference#fallbackmodel)', () => {
		const r = resolveSettings({
			user: j({ fallbackModel: ['claude-haiku-4-5'] }),
			project: j({ fallbackModel: ['claude-sonnet-5'] })
		});
		expect(valueAt(r, 'fallbackModel')).toEqual(['claude-sonnet-5']);
		expect(r.from.fallbackModel).toBe('project');
	});

	it('modelPicker is ignored in project and local settings', () => {
		const picker = { rows: ['opus'] };
		const r = resolveSettings({ project: j({ modelPicker: picker }), user: j({}) });
		expect(valueAt(r, 'modelPicker')).toBeUndefined();
		expect(r.ignored).toEqual([
			{ source: 'project', path: 'modelPicker', value: picker, reason: 'notFromProject' }
		]);
	});
});

describe('permission rules across levels (permissions#settings-precedence)', () => {
	const decideWith = (files: Parameters<typeof resolveSettings>[0], command: string) =>
		decide({ tool: 'Bash', command }, permissionRules(resolveSettings(files)), 'default', env);

	it('a project deny blocks a user allow, and the reverse', () => {
		const allow = j({ permissions: { allow: ['Bash(git push *)'] } });
		const deny = j({ permissions: { deny: ['Bash(git push *)'] } });
		const a = decideWith({ user: allow, project: deny }, 'git push origin main');
		expect([a.decision, a.rule?.source]).toEqual(['deny', 'project']);
		const b = decideWith({ user: deny, project: allow }, 'git push origin main');
		expect([b.decision, b.rule?.source]).toEqual(['deny', 'user']);
	});

	it('a local "don\'t ask again" allow doesn\'t outrank a project ask (settings#permission-rules-combine-differently-than-you-expected)', () => {
		const out = decideWith(
			{
				project: j({ permissions: { ask: ['Bash(npm run db:migrate *)'] } }),
				local: j({ permissions: { allow: ['Bash(npm run db:migrate)'] } })
			},
			'npm run db:migrate'
		);
		expect([out.decision, out.reason]).toEqual(['ask', 'askRule']);
	});
});

describe('what a file can and cannot set', () => {
	it('defaultMode bypassPermissions/auto: not from project or local, fine from user (settings-reference#permissions-defaultmode)', () => {
		const bypass = j({ permissions: { defaultMode: 'bypassPermissions' } });
		const fromProject = resolveSettings({ project: bypass });
		expect(valueAt(fromProject, 'permissions.defaultMode')).toBeUndefined();
		expect(fromProject.ignored[0]).toMatchObject({
			source: 'project',
			path: 'permissions.defaultMode',
			reason: 'notFromProject'
		});
		expect(
			valueAt(
				resolveSettings({ local: j({ permissions: { defaultMode: 'auto' } }) }),
				'permissions.defaultMode'
			)
		).toBeUndefined();
		expect(valueAt(resolveSettings({ user: bypass }), 'permissions.defaultMode')).toBe(
			'bypassPermissions'
		);
		expect(
			valueAt(
				resolveSettings({ project: j({ permissions: { defaultMode: 'acceptEdits' } }) }),
				'permissions.defaultMode'
			)
		).toBe('acceptEdits');
	});

	it('project allow rules wait for trust, deny and ask do not, local allow does not (permissions#project-allow-rules-and-workspace-trust)', () => {
		const files = {
			project: j({
				permissions: {
					allow: ['Bash(npm run *)'],
					deny: ['Read(./.env)'],
					additionalDirectories: ['../shared']
				}
			}),
			local: j({ permissions: { allow: ['Bash(git commit *)'] } })
		};
		const r = resolveSettings(files, { trusted: false });
		expect(valueAt(r, 'permissions')).toEqual({
			deny: ['Read(./.env)'],
			allow: ['Bash(git commit *)']
		});
		expect(r.ignored.map((i) => [i.path, i.reason])).toEqual([
			['permissions.allow', 'waitsForTrust'],
			['permissions.additionalDirectories', 'waitsForTrust']
		]);
		expect(valueAt(resolveSettings(files), 'permissions.allow')).toEqual([
			'Bash(git commit *)',
			'Bash(npm run *)'
		]);
	});

	it("allowManagedPermissionRulesOnly drops every other file's rules (settings-reference#allowmanagedpermissionrulesonly)", () => {
		const r = resolveSettings({
			managed: j({
				allowManagedPermissionRulesOnly: true,
				permissions: { deny: ['Bash(git push *)'] }
			}),
			cli: j({ permissions: { allow: ['Bash(npm run *)'] } }),
			user: j({ permissions: { deny: ['Read(./.env)'], ask: ['Bash(rm *)'] } })
		});
		expect(permissionRules(r).map((x) => x.text)).toEqual(['Bash(git push *)']);
		expect(r.ignored.every((i) => i.reason === 'managedRulesOnly')).toBe(true);
	});

	it('a restrictive true holds from any scope (settings#exceptions-to-managed-settings-precedence)', () => {
		const r = resolveSettings({
			managed: j({ disableRemoteControl: false, spinnerTipsEnabled: false }),
			project: j({ disableRemoteControl: true, spinnerTipsEnabled: true })
		});
		expect(valueAt(r, 'disableRemoteControl')).toBe(true);
		expect(r.from.disableRemoteControl).toBe('project');
		expect(r.overridden).toContainEqual({
			source: 'managed',
			path: 'disableRemoteControl',
			value: false,
			by: 'project',
			restrictive: true
		});
		// An ordinary key still follows the levels.
		expect(valueAt(r, 'spinnerTipsEnabled')).toBe(false);
	});
});

describe('working directories from settings (permissions#working-directories)', () => {
	it('additionalDirectories and --add-dir become working directories; the block keys reach decide', () => {
		const r = resolveSettings({
			local: j({
				permissions: {
					additionalDirectories: ['../shared', '~/timetables'],
					blockWritesOutsideWorkingDirectories: true
				}
			})
		});
		const e = sessionEnv(r, env, ['/srv/fixtures']);
		expect(e.additionalDirectories).toEqual([
			'/srv/fixtures',
			'/home/you/shared',
			'/home/you/timetables'
		]);
		expect(e.blockWritesOutside).toBe(true);
		const read = decide({ tool: 'Read', path: '/home/you/shared/fares.json' }, [], 'default', e);
		expect(read.reason).toBe('readOnly');
		const edit = decide({ tool: 'Edit', path: '/tmp/x.md' }, [], 'bypassPermissions', e);
		expect(edit.reason).toBe('outsideBlocked');
	});
});

describe('broken files (settings#fix-a-broken-settings-file)', () => {
	it('invalid JSON skips the whole file', () => {
		const r = resolveSettings({
			user: '{ "permissions": { "allow": ["Bash(npm run *)"] }',
			project: j({ model: 'claude-sonnet-5' })
		});
		expect(r.effective).toEqual({ model: 'claude-sonnet-5' });
		expect(r.ignored).toMatchObject([{ source: 'user', reason: 'brokenFile' }]);
	});

	it('a malformed rule is skipped, the rest of the file applies (the docs\' "Bash(ls) x")', () => {
		const r = resolveSettings({
			project: j({
				model: 'claude-sonnet-5',
				permissions: { allow: ['Bash(ls) x', 'Bash(npm run *)'] }
			})
		});
		expect(valueAt(r, 'permissions.allow')).toEqual(['Bash(npm run *)']);
		expect(valueAt(r, 'model')).toBe('claude-sonnet-5');
		expect(r.ignored).toEqual([
			{ source: 'project', path: 'permissions.allow', value: 'Bash(ls) x', reason: 'invalidRule' }
		]);
	});
});
