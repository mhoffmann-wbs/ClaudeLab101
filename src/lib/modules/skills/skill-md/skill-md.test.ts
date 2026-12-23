// Pins what skills/skill-md claims, through sim/skills (play.ts).

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { injectedCheck } from '#lib/sim/skills/check.ts';
import { parseSkill } from '#lib/sim/skills/define.ts';
import { ROUTES_OUTPUT, SKILL_PATH, skillFile, tries } from './examples.ts';
import { env, play } from './play.ts';

const repo = resolve(import.meta.dirname, '../../../../../starter/sleeper');
const base = { file: skillFile, message: 'direct' as const, later: 0 };
const text = (p: ReturnType<typeof play>) => (p.rendered?.ok ? p.rendered.text : '');

describe('skills/skill-md', () => {
	it('the lesson’s file is the starter’s, and the routes are what its script prints', () => {
		expect(readFileSync(resolve(repo, SKILL_PATH), 'utf8')).toBe(skillFile);
		const out = execFileSync(process.execPath, ['scripts/quote.ts', '--routes'], {
			cwd: repo,
			encoding: 'utf8'
		});
		expect(out).toBe(ROUTES_OUTPUT);
	});

	it('before you type: one line with name and description, far smaller than the body; the menu shows the hint', () => {
		const p = play(base);
		expect(p.listing).toMatchObject({ shown: 'full', truncated: false });
		expect(p.listing.text).toMatch(/^quote: Quotes the fare for a night-train trip\./);
		expect(p.listingTokens * 3).toBeLessThan(p.bodyTokens);
		expect(p.menu).toEqual({ listed: true, label: '/quote [route] [class] [passengers]' });
	});

	it('/quote NT401 couchette 2: you invoke it, the arguments and the routes are in the text', () => {
		const p = play(base);
		expect(p.who).toEqual({ invoker: 'you', args: 'NT401 couchette 2' });
		expect(text(p)).toMatch(/^Quote the fare for 2 passenger\(s\) on NT401, class couchette\.\n/);
		expect(text(p)).toContain('NT401  Hamburg → Vienna');
		expect(text(p)).not.toContain('!`');
		expect(p.rendered).toMatchObject({ appendedArguments: false });
	});

	it('terminal task: Claude’s own quote call needs no prompt in that turn, and the script finds no couchette fare', () => {
		const def = parseSkill(skillFile, 'quote');
		const command = 'node scripts/quote.ts NT401 couchette 2';
		expect(injectedCheck(def, [], 'default', env)(command)).toBe('allow');
		expect(injectedCheck({ ...def, allowedTools: [] }, [], 'default', env)(command)).toBe('ask');
		let stderr = '';
		try {
			execFileSync(process.execPath, command.split(' ').slice(1), { cwd: repo, stdio: 'pipe' });
		} catch (e) {
			stderr = String((e as { stderr: Buffer }).stderr);
		}
		expect(stderr).toContain('No fare for couchette yet');
	});

	it('try: /quote NT401 leaves the named class and passengers empty', () => {
		const p = play({ ...base, message: 'oneArg' });
		expect(text(p)).toMatch(/^Quote the fare for {2}passenger\(s\) on NT401, class \.\n/);
	});

	it('a question that matches: Claude may load it; /quote later in the message: permission', () => {
		expect(play({ ...base, message: 'ask' }).who).toEqual({ invoker: 'claude' });
		expect(play({ ...base, message: 'permission' }).who).toEqual({
			invoker: 'claudeWithPermission'
		});
	});

	it('try: disable-model-invocation removes the line; only the question no longer reaches the skill', () => {
		const p = play({ ...base, file: tries.manualOnly });
		expect(p.listing).toMatchObject({ shown: 'hidden', why: 'disableModelInvocation' });
		expect(p.listingTokens).toBe(0);
		expect(play({ ...base, file: tries.manualOnly, message: 'ask' }).who.refused).toBe(
			'notForClaude'
		);
		for (const message of ['direct', 'oneArg', 'permission'] as const)
			expect(play({ ...base, file: tries.manualOnly, message }).rendered?.ok, message).toBe(true);
	});

	it('try: without allowed-tools the ! command would need approval, so the invocation aborts', () => {
		const p = play({ ...base, file: tries.noAllowedTools });
		expect(p.rendered).toMatchObject({
			ok: false,
			reason: 'notAllowed',
			injection: { command: 'node scripts/quote.ts --routes', decision: 'ask' }
		});
	});

	it('try: after a compaction /quote comes back with four later skills, not with five', () => {
		const four = play({ ...base, later: 4 }).after;
		expect(four.find((r) => r.skill === 'quote')!.status).toBe('full');
		expect(four.filter((r) => r.status === 'truncated')).toHaveLength(4);
		const five = play({ ...base, later: 5 }).after;
		expect(five.find((r) => r.skill === 'quote')!.status).toBe('dropped');
	});
});
