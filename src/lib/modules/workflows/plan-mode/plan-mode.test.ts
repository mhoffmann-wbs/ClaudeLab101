// Pins what the module claims about the plan-mode workflow, through sim/permissions.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	choices,
	code,
	commit,
	explore,
	settings,
	tryCommitRules,
	tryEditRule,
	type Choice
} from './examples.ts';
import { decideIn } from './play.ts';

const allow = (JSON.parse(settings) as { permissions: { allow: string[] } }).permissions.allow;
const ids: Choice[] = choices.map((c) => c.id);

describe('workflows/plan-mode', () => {
	it('starts the terminal task with the same settings as the lesson', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab/plan-mode.json');
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(settings));
	});

	it('the approve options switch to acceptEdits and default; keep planning stays in plan', () => {
		expect(choices.map((c) => c.mode)).toEqual(['acceptEdits', 'default', 'plan']);
	});

	it('explore: reads, grep and the allowed tests run in plan mode without a prompt', () => {
		for (const s of explore)
			for (const c of ids)
				expect(decideIn(s.call, allow, 'explore', c).decision, s.id).toBe('allow');
		expect(decideIn(explore[2].call, allow, 'explore', 'manual').reason).toBe('readOnly');
		expect(decideIn(explore[3].call, allow, 'explore', 'manual').reason).toBe('allowRule');
	});

	it('code and commit: each option decides as the text says', () => {
		for (const s of [...code, ...commit])
			for (const c of ids)
				expect(decideIn(s.call, allow, 'after', c).decision, `${s.id} ${c}`).toBe(s.expect[c]);
	});

	it('keep planning: the edits wait for the plan', () => {
		expect(decideIn(code[0].call, allow, 'after', 'keepPlanning').reason).toBe('planEdit');
	});

	it('try 1: with auto-accept edits only git add and git commit ask, since they are no file edits', () => {
		const asks = [...code, ...commit].filter(
			(s) => decideIn(s.call, allow, 'after', 'autoAccept').decision === 'ask'
		);
		expect(asks.map((s) => s.id)).toEqual(['add', 'commit']);
		expect(decideIn(commit[0].call, allow, 'after', 'autoAccept').reason).toBe('prompt');
	});

	it('try 2: allow rules for git add and git commit let the commit through in both yes options', () => {
		for (const c of ['autoAccept', 'manual'] as Choice[])
			for (const s of commit)
				expect(decideIn(s.call, tryCommitRules, 'after', c).decision, `${s.id} ${c}`).toBe('allow');
		// …and in plan mode too, since plan mode lets commands through that an allow rule approves.
		expect(decideIn(commit[1].call, tryCommitRules, 'after', 'keepPlanning').decision).toBe(
			'allow'
		);
	});

	it('try 3: an Edit allow rule approves edits after manual approval, but not while planning', () => {
		expect(decideIn(code[0].call, tryEditRule, 'after', 'manual')).toMatchObject({
			decision: 'allow',
			reason: 'allowRule'
		});
		expect(decideIn(code[0].call, tryEditRule, 'after', 'keepPlanning')).toMatchObject({
			decision: 'ask',
			reason: 'planEdit'
		});
	});
});
