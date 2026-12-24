// Plays every mission through the simulators: the start misses at least one goal, the reference
// solution reaches all of them. Then pins what each mission's hints and success text claim.

import { describe, expect, it } from 'vitest';
import { labFiles, writeFile, type FileKey } from '#lib/lab/files.ts';
import { runScenario } from '#lib/lab/run.ts';
import { ROOT, type Setup } from '#lib/lab/setup.ts';
import { chapters } from '#lib/modules/chapters.ts';
import { resolveSettings } from '#lib/sim/settings/resolve.ts';
import { checkGoals, memoryAt, solvedSetup } from './check.ts';
import { getMission, missions } from './index.ts';
import type { Mission } from './types.ts';

const met = (setup: Setup, m: Mission) =>
	Object.entries(checkGoals(setup, m.goals))
		.filter(([, s]) => s.ok)
		.map(([id]) => id);

/** The mission's solution with one file's text changed. */
function variant(m: Mission, key: FileKey, change: (text: string) => string): Setup {
	const setup = solvedSetup(m);
	const file = labFiles(setup).find((f) => f.key === key)!;
	writeFile(setup, key, change(file.text));
	return setup;
}

describe('missions', () => {
	it('have unique ids, a known chapter and goals with unique ids', () => {
		expect(new Set(missions.map((m) => m.id)).size).toBe(missions.length);
		for (const m of missions) {
			expect(chapters.map((c) => c.id)).toContain(m.chapter);
			expect(m.id.startsWith(`${m.chapter}-`)).toBe(true);
			expect(new Set(m.goals.map((g) => g.id)).size).toBe(m.goals.length);
			expect(m.hints.length).toBeGreaterThan(0);
		}
	});

	describe.each(missions.map((m) => [m.id, m] as const))('%s', (_, m) => {
		it('opens and solves in files the editor lists', () => {
			const keys = labFiles(m.start()).map((f) => f.key);
			expect(keys).toContain(m.open);
			for (const key of Object.keys(m.solution)) expect(keys).toContain(key);
		});

		it('starts with nothing ignored and misses a goal', () => {
			const start = m.start();
			expect(resolveSettings(start.settings, { trusted: start.trusted }).ignored).toEqual([]);
			expect(met(start, m).length).toBeLessThan(m.goals.length);
		});

		it('the reference solution reaches every goal, with nothing ignored', () => {
			const solved = solvedSetup(m);
			expect(resolveSettings(solved.settings, { trusted: solved.trusted }).ignored).toEqual([]);
			expect(met(solved, m)).toEqual(m.goals.map((g) => g.id));
		});
	});
});

describe('permissions-team-rules', () => {
	const m = getMission('permissions-team-rules')!;

	it('starts with only the two guards met', () => {
		expect(met(m.start(), m)).toEqual(['readme', 'rm']);
	});

	it('a wider allow or acceptEdits breaks the guards (hint 3)', () => {
		const wide = variant(m, 'settings:project', (t) =>
			t.replace('"Edit(src/**)"', '"Edit(src/**)", "Bash(*)"')
		);
		expect(met(wide, m)).not.toContain('rm');
		const accept = solvedSetup(m);
		accept.settings.local = '{ "permissions": { "defaultMode": "acceptEdits" } }';
		expect(met(accept, m)).not.toContain('rm');
		expect(met(accept, m)).not.toContain('readme');
	});

	it('the same rules in the local file miss the project goals', () => {
		const local = m.start();
		local.settings.local = m.solution['settings:project'];
		expect(met(local, m)).toEqual(['env', 'push', 'readme', 'rm']);
	});

	it('success: a local allow can’t open git push again, and the compound command is refused', () => {
		const s = solvedSetup(m);
		s.settings.local = '{ "permissions": { "allow": ["Bash(git push *)"] } }';
		expect(runScenario(s, { tool: 'Bash', command: 'git push origin main' }).decision).toBe('deny');
		const compound = runScenario(solvedSetup(m), {
			tool: 'Bash',
			command: 'npm test && git push origin main'
		});
		expect(compound.decision).toBe('deny');
	});
});

describe('memory-seat-map-rule', () => {
	const m = getMission('memory-seat-map-rule')!;
	const rule = `memory:${ROOT}/.claude/rules/seatmap.md` as const;

	it('starts with the notes loaded everywhere', () => {
		expect(met(m.start(), m)).toEqual(['src', 'test', 'script', 'commands']);
	});

	it('moving the section without paths loads it at launch (hint 1)', () => {
		const s = variant(m, rule, (t) => t.replace(/^---[\s\S]*?---\n/, ''));
		expect(met(s, m)).not.toContain('notAtLaunch');
	});

	it('one glob does it too; src/** also catches fares.ts (hint 3)', () => {
		const glob = variant(m, rule, (t) =>
			t.replace(/paths:[\s\S]*?---/, "paths:\n  - '**/seatmap*.ts'\n---")
		);
		expect(met(glob, m)).toEqual(m.goals.map((g) => g.id));
		const wide = variant(m, rule, (t) => t.replace("'src/seatmap.ts'", "'src/**'"));
		expect(met(wide, m)).not.toContain('fares');
	});

	it('success: the fares rule is not in context at launch and loads with src/fares.ts', () => {
		const s = solvedSetup(m);
		const fares = `${ROOT}/.claude/rules/fares.md`;
		expect(memoryAt(s).loaded.map((f) => f.path)).not.toContain(fares);
		expect(memoryAt(s, { tool: 'Read', path: 'src/fares.ts' }).loaded.map((f) => f.path)).toContain(
			fares
		);
	});
});

describe('hooks-timetable-freeze', () => {
	const m = getMission('hooks-timetable-freeze')!;

	it('starts with the freeze blocking everything', () => {
		expect(met(m.start(), m)).toEqual(['edit', 'write', 'push']);
		const read = runScenario(m.start(), { tool: 'Read', path: 'src/fares.ts' });
		expect(read.reason).toBe('hookDeny');
	});

	it('success: a Bash matcher without if blocks npm test before any allow rule', () => {
		const s = variant(m, 'settings:project', (t) => t.replace('"if": "Bash(git push *)",', ''));
		const test = runScenario(s, { tool: 'Bash', command: 'npm test' });
		expect(test.decision).toBe('deny');
		expect(test.reason).toBe('hookDeny');
		expect(met(s, m)).not.toContain('test');
		expect(met(s, m)).not.toContain('log');
	});

	it('a deny rule for git push is not the hook (the goal names the hook)', () => {
		const s = variant(m, 'settings:project', (t) =>
			t
				.replace('"if": "Bash(git push *)",', '"if": "Bash(git nothing)",')
				.replace('"deny": ["Read(./.env)"]', '"deny": ["Read(./.env)", "Bash(git push *)"]')
		);
		expect(runScenario(s, { tool: 'Bash', command: 'git push origin main' }).reason).toBe(
			'denyRule'
		);
		expect(met(s, m)).not.toContain('push');
	});
});
