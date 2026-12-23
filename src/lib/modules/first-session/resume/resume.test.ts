// Pins what the module's text claims about rewind, /clear and resuming, through sim/session.

import { describe, expect, it } from 'vitest';
import { restoreCode, rewind, rewindMenu } from '#lib/sim/session/checkpoints.ts';
import { flagsToRepeat, modeOnResume } from '#lib/sim/session/resume.ts';
import { conversation as c, expectFirst, launchWithSettings } from './examples.ts';

const outcome = (k: number, path: string) => restoreCode(c, k).find((o) => o.path === path);

describe('first-session/resume', () => {
	it('restore code to before prompt 1: the two edited files go back, the rest stays', () => {
		expect(Object.fromEntries(restoreCode(c, 0).map((o) => [o.path, o.verdict]))).toEqual(
			expectFirst
		);
		expect(rewind(c, 0, 'code').files['src/cabins.ts']).toBe('orig');
	});

	it('the sed rename is undone in src/cabins.ts (Claude had edited it) but stays in src/seatmap.ts', () => {
		expect(outcome(1, 'src/cabins.ts')).toMatchObject({
			verdict: 'restored',
			after: 'places',
			undoesOthers: true
		});
		expect(outcome(1, 'src/seatmap.ts')).toMatchObject({
			verdict: 'untracked',
			after: 'berthsOnly'
		});
	});

	it('the database npm run db:migrate created stays', () => {
		for (const k of [0, 1, 2])
			expect(outcome(k, 'data/sleeper.db')!.verdict, String(k)).toBe('untracked');
		expect(rewind(c, 0, 'codeAndConversation').files['data/sleeper.db']).toBe('db');
	});

	it('your comment in src/cabins.ts is lost; your fix in src/fares.ts stays', () => {
		for (const k of [0, 1, 2])
			expect(outcome(k, 'src/cabins.ts')!.losesYours, String(k)).toBe(true);
		expect(outcome(2, 'src/cabins.ts')!.after).toBe('berths');
		expect(outcome(2, 'src/fares.ts')!.verdict).toBe('untracked');
	});

	it('every prompt offers the code options; restoring the conversation refills the input', () => {
		expect(rewindMenu(c).every((m) => m.code)).toBe(true);
		const r = rewind(c, 1, 'conversation');
		expect(r.prompts).toEqual([c.turns[0].prompt]);
		expect(r.input).toBe(c.turns[1].prompt);
		expect(r.files['src/cabins.ts']).toBe('berthsYours');
	});

	it('terminal task: --continue in Manual mode comes back in Manual mode', () => {
		expect(modeOnResume('default', { autoAvailable: true })).toBe('default');
		// … unless a settings file's defaultMode takes effect
		expect(
			modeOnResume('default', { autoAvailable: true, settingsDefaultMode: 'acceptEdits' })
		).toBe('acceptEdits');
	});

	it('a --settings file isn’t restored: pass it again', () => {
		expect(flagsToRepeat(launchWithSettings)).toEqual(['--settings', 'lab/allow-deny.json']);
	});

	it('try: restore code to before prompt 3 keeps the rename but drops your comment', () => {
		expect(rewind(c, 2, 'code').files).toMatchObject({
			'src/cabins.ts': 'berths',
			'src/seatmap.ts': 'berthsOnly',
			'src/fares.ts': 'faresYours'
		});
	});
});
