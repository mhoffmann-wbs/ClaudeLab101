// Checkpoints and resuming, pinned from the docs: checkpointing (C#…) and sessions (S#…).

import { describe, expect, it } from 'vitest';
import { currentFiles, restoreCode, rewind, rewindMenu, type Conversation } from './checkpoints.ts';
import { clear, continueTarget, flagsToRepeat, modeOnResume, type SavedSession } from './resume.ts';

const conv = (turns: Conversation['turns'], start: Record<string, string> = { 'a.ts': 'a0' }) => ({
	start,
	turns
});
const verdicts = (c: Conversation, k: number) =>
	Object.fromEntries(restoreCode(c, k).map((o) => [o.path, o.verdict]));

describe('checkpoints (C#how-checkpoints-work, C#rewind-and-summarize)', () => {
	it('every prompt is a checkpoint; Restore code puts the edited files back', () => {
		const c = conv([
			{ prompt: 'p1', changes: [{ path: 'a.ts', by: 'edit', content: 'a1' }] },
			{ prompt: 'p2', changes: [{ path: 'a.ts', by: 'edit', content: 'a2' }] }
		]);
		expect(rewind(c, 1, 'code').files['a.ts']).toBe('a1');
		expect(rewind(c, 0, 'code').files['a.ts']).toBe('a0');
	});

	it('a file Claude created is gone after a restore to before it existed (assumed)', () => {
		const c = conv([{ prompt: 'p1', changes: [{ path: 'b.ts', by: 'edit', content: 'b1' }] }]);
		expect(rewind(c, 0, 'code').files['b.ts']).toBeNull();
	});

	it('Restore conversation keeps the code and puts the prompt back in the input', () => {
		const c = conv([
			{ prompt: 'p1', changes: [] },
			{ prompt: 'p2', changes: [{ path: 'a.ts', by: 'edit', content: 'a2' }] }
		]);
		const r = rewind(c, 1, 'conversation');
		expect(r).toMatchObject({ prompts: ['p1'], input: 'p2' });
		expect(r.files['a.ts']).toBe('a2');
		expect(rewind(c, 1, 'code').prompts).toEqual(['p1', 'p2']);
		expect(rewind(c, 1, 'codeAndConversation')).toMatchObject({ prompts: ['p1'], input: 'p2' });
	});

	it('the code options appear only when the checkpoint has tracked changes to revert', () => {
		const c = conv([
			{ prompt: 'p1', changes: [{ path: 'a.ts', by: 'edit', content: 'a1' }] },
			{ prompt: 'p2', changes: [{ path: 'x.ts', by: 'bash', content: 'x1' }] }
		]);
		expect(rewindMenu(c).map((m) => m.code)).toEqual([true, false]);
	});
});

describe('limitations (C#limitations)', () => {
	it('a file only Bash changed isn’t tracked and stays as it is', () => {
		const c = conv([{ prompt: 'p1', changes: [{ path: 'x.ts', by: 'bash', content: 'x1' }] }], {
			'x.ts': 'x0'
		});
		expect(verdicts(c, 0)).toEqual({ 'x.ts': 'untracked' });
		expect(rewind(c, 0, 'code').files['x.ts']).toBe('x1');
	});

	it('once Claude edited a file, later Bash changes to it are undone', () => {
		const c = conv([
			{ prompt: 'p1', changes: [{ path: 'a.ts', by: 'edit', content: 'a1' }] },
			{ prompt: 'p2', changes: [{ path: 'a.ts', by: 'bash', content: 'a1-sed' }] }
		]);
		expect(rewind(c, 1, 'code').files['a.ts']).toBe('a1');
		expect(restoreCode(c, 1)[0]).toMatchObject({ verdict: 'restored', undoesOthers: true });
	});

	it('Bash changes before Claude’s first edit of a file stay (the first snapshot holds them)', () => {
		const c = conv([
			{
				prompt: 'p1',
				changes: [
					{ path: 'a.ts', by: 'bash', content: 'a0-sed' },
					{ path: 'a.ts', by: 'edit', content: 'a1' }
				]
			}
		]);
		expect(rewind(c, 0, 'code').files['a.ts']).toBe('a0-sed');
	});

	it('a subagent’s edits stay, except in files Claude had already edited', () => {
		const c = conv(
			[
				{ prompt: 'p1', changes: [{ path: 'a.ts', by: 'edit', content: 'a1' }] },
				{
					prompt: 'p2',
					changes: [
						{ path: 'a.ts', by: 'subagent', content: 'a2' },
						{ path: 'y.ts', by: 'subagent', content: 'y1' }
					]
				}
			],
			{ 'a.ts': 'a0', 'y.ts': 'y0' }
		);
		expect(verdicts(c, 1)).toEqual({ 'a.ts': 'restored', 'y.ts': 'untracked' });
	});

	it('restoring discards your own later changes to a file Claude edited, not to other files', () => {
		const c = conv(
			[
				{ prompt: 'p1', changes: [{ path: 'a.ts', by: 'edit', content: 'a1' }] },
				{
					prompt: 'p2',
					changes: [
						{ path: 'a.ts', by: 'you', content: 'a1-mine' },
						{ path: 'z.ts', by: 'you', content: 'z1' }
					]
				}
			],
			{ 'a.ts': 'a0', 'z.ts': 'z0' }
		);
		const out = restoreCode(c, 1);
		expect(out.find((o) => o.path === 'a.ts')).toMatchObject({
			verdict: 'restored',
			losesYours: true
		});
		expect(out.find((o) => o.path === 'z.ts')).toMatchObject({ verdict: 'untracked' });
		expect(currentFiles(c)['z.ts']).toBe('z1');
	});
});

describe('resuming (S#resume-a-session, S#permission-mode-on-resume)', () => {
	const s = (id: string, cwd: string, lastActive: number): SavedSession => ({
		id,
		cwd,
		lastActive,
		endedIn: 'default',
		prompts: []
	});

	it('--continue reopens the most recent session in the current directory', () => {
		const all = [s('a', '/r', 1), s('b', '/r', 3), s('c', '/other', 9)];
		expect(continueTarget(all, '/r')?.id).toBe('b');
		expect(continueTarget(all, '/none')).toBeUndefined();
	});

	it('/clear saves the session you leave and starts an empty one', () => {
		const cur = { ...s('a', '/r', 1), prompts: ['p1'] };
		const r = clear([], cur, 'b', 2);
		expect(r.saved.map((x) => x.id)).toEqual(['a']);
		expect(r.current).toMatchObject({ id: 'b', prompts: [] });
		expect(continueTarget(r.saved, '/r')?.prompts).toEqual(['p1']);
	});

	it('the Terminal rows of the mode table', () => {
		const auto = { autoAvailable: true };
		expect(modeOnResume('default', auto)).toBe('default');
		expect(modeOnResume('default', { ...auto, settingsDefaultMode: 'acceptEdits' })).toBe(
			'acceptEdits'
		);
		expect(modeOnResume('bypassPermissions', auto)).toBe('auto');
		expect(modeOnResume('plan', auto)).toBe('plan');
		expect(modeOnResume('plan', { ...auto, forkSession: true })).toBe('auto');
		expect(modeOnResume('auto', auto)).toBe('auto');
		expect(modeOnResume('acceptEdits', auto)).toBe('acceptEdits');
		expect(modeOnResume('plan', { ...auto, permissionMode: 'default' })).toBe('default');
	});

	it('flags to pass again: the docs’ example claude --continue --add-dir ../shared', () => {
		expect(flagsToRepeat(['--add-dir', '../shared'])).toEqual(['--add-dir', '../shared']);
		expect(
			flagsToRepeat([
				'--permission-mode',
				'default',
				'--settings',
				'lab/x.json',
				'--model',
				'haiku'
			])
		).toEqual(['--settings', 'lab/x.json']);
		expect(flagsToRepeat(['--settings=lab/x.json'])).toEqual(['--settings=lab/x.json']);
	});
});
