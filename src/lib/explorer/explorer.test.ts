// Pins what the Session Explorer shows: the reference session step by step, and what each preset
// changes, through runSession (sim/session/run.ts).

import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import { presetById as labPreset } from '#lib/lab/presets.ts';
import { ROOT } from '#lib/lab/setup.ts';
import { runSession, type Trace, type TraceEvent } from '#lib/sim/session/run.ts';
import { allPresets, presets, reference, type Preset } from './presets.ts';
import { MODEL, prompts, says, script, stepIds } from './script.ts';

const play = (p: Preset): Trace =>
	runSession(script, { setup: p.setup(), model: MODEL, answers: p.answers });

type ToolEvent = Extract<TraceEvent, { kind: 'tool' }>;
const toolAt = (t: Trace, id: string) =>
	t.events.find((e): e is ToolEvent => e.kind === 'tool' && e.id === id);

/** What a preset's `expect` looks at, read from a trace. */
function outcome(t: Trace, step: string): Preset['expect'] {
	const i = t.events.findIndex((e) => e.id === step);
	if (i < 0) return { notMade: true };
	const e = t.events[i];
	const out: Preset['expect'] = {};
	if (e.kind === 'tool') Object.assign(out, { status: e.status, reason: e.outcome.reason });
	if (t.events[i - 1]?.kind === 'compact') out.compactBefore = true;
	return out;
}

describe('explorer/script', () => {
	it('the log search returns what the starter’s logs/ really hold: about 150K tokens, and the couchette failures from 3 March', () => {
		const dir = resolve(import.meta.dirname, '../../../starter/sleeper/logs');
		const lines = readdirSync(dir)
			.filter((f) => /^bookings-2026-03-\d\d\.log$/.test(f))
			.sort()
			.flatMap((f) => readFileSync(resolve(dir, f), 'utf8').split('\n'))
			.filter((l) => l.includes('NT401'));
		const step = script.turns.flatMap((t) => t.steps).find((s) => s.id === 'grepLogs')!;
		const tokens = estimateTokens(lines.join('\n') + '\n');
		expect(step.kind === 'tool' && Math.abs(step.result.tokens - tokens) / tokens).toBeLessThan(
			0.05
		);
		const failed = lines.filter((l) => l.includes('No fare for couchette yet'));
		expect(failed[0].slice(0, 10)).toBe('2026-03-03');
		expect(says.logsFound.en).toContain('From 3 March');
	});

	it('every step id is unique and every text step has EN and DE text', () => {
		const ids = stepIds().map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const s of stepIds()) {
			const step = script.turns
				.flatMap((t) => t.steps)
				.concat(
					script.turns.flatMap((t) =>
						t.steps.flatMap((x) => (x.kind === 'tool' ? (x.ifRefused ?? []) : []))
					)
				)
				.find((x) => x.id === s.id)!;
			if (step.kind === 'say') expect(Object.keys(says[s.id])).toEqual(['en', 'de']);
		}
		expect(script.turns.map((t) => t.id)).toEqual(Object.keys(prompts));
	});
});

describe('explorer: the reference session', () => {
	const t = play(reference);
	const status = (id: string) => toolAt(t, id)?.status;

	it('each tool call, as the reference setup decides it', () => {
		expect(
			t.events
				.filter((e): e is ToolEvent => e.kind === 'tool')
				.map((e) => [e.id, e.status, e.outcome.reason])
		).toEqual([
			['readFares', 'ran', 'readOnly'],
			['readTariff', 'ran', 'readOnly'],
			['editTariff', 'denied', 'hookDeny'],
			['editFares', 'ran', 'allowRule'],
			['editTest', 'approved', 'prompt'],
			['test', 'ran', 'allowRule'],
			['readMigration', 'ran', 'readOnly'],
			['dbMigrate', 'approved', 'askRule'],
			['push', 'approved', 'prompt'],
			['grepLogs', 'ran', 'readOnly'],
			['readFares2', 'ran', 'readOnly']
		]);
	});

	it('the hook’s stderr reaches Claude, which leaves src/legacy/ alone', () => {
		const e = toolAt(t, 'editTariff')!;
		expect(e.pre.effect.reasons[0]).toMatch(/src\/legacy\//);
		const next = t.events[t.events.indexOf(e) + 1];
		expect([next.kind, next.id]).toEqual(['say', 'legacyBlocked']);
	});

	it('instruction files: CLAUDE.md, the testing rule and your user file at launch; the fares rule on the first read of src/fares.ts; migrations/CLAUDE.md with the migration', () => {
		const start = t.events[0];
		expect(
			start.kind === 'start' && start.memory.map((m) => m.path.replace(ROOT + '/', ''))
		).toEqual(['/home/you/.claude/CLAUDE.md', 'CLAUDE.md', '.claude/rules/testing.md']);
		const loaded = (id: string) => toolAt(t, id)!.memory.map((m) => m.path.replace(ROOT + '/', ''));
		expect(loaded('readFares')).toEqual(['.claude/rules/fares.md']);
		expect(loaded('readTariff')).toEqual([]);
		expect(loaded('readMigration')).toEqual(['migrations/CLAUDE.md']);
		expect(loaded('readFares2')).toEqual([]);
	});

	it('the prompts: the test file asks with a file prompt, db:migrate with an ask rule, git push with "don’t ask again"', () => {
		expect(toolAt(t, 'editTest')!.prompt?.kind).toBe('file');
		expect(toolAt(t, 'dbMigrate')!.outcome.rule?.text).toBe('Bash(npm run db:migrate)');
		expect(toolAt(t, 'push')!.prompt?.saves).toEqual(['Bash(git push origin main *)']);
		expect(status('push')).toBe('approved');
	});

	it('on the default window (400K on Opus 5.5) the session never compacts', () => {
		expect(t.window.source).toBe('auto');
		expect(t.events.some((e) => e.kind === 'compact')).toBe(false);
		expect(t.events.at(-1)!.context.total).toBeGreaterThan(150_000);
	});

	it('three turns, each ended by Claude', () => {
		expect(t.events.filter((e) => e.kind === 'stop').map((e) => e.kind === 'stop' && e.by)).toEqual(
			['claude', 'claude', 'claude']
		);
		expect(t.endedIn).toBe('default');
	});
});

describe('explorer/presets', () => {
	it('ids are unique; a lab preset named exists', () => {
		const ids = allPresets.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const p of allPresets) if (p.lab) expect(labPreset(p.lab)).toBeDefined();
	});

	it.each(allPresets.map((p) => [p.id, p] as const))('%s: the step turns out as pinned', (_, p) => {
		expect(outcome(play(p), p.step)).toMatchObject(p.expect);
	});

	it.each(presets.map((p) => [p.id, p] as const))(
		'%s: the reference setup does something else at that step',
		(_, p) => {
			expect(outcome(play(reference), p.step)).not.toMatchObject(p.expect);
		}
	);

	it('refuseTestEdit: the turn stops at the refused edit, the next prompt runs as usual', () => {
		const t = play(presets.find((p) => p.id === 'refuseTestEdit')!);
		const e = toolAt(t, 'editTest')!;
		expect([e.status, e.endsTurn]).toEqual(['refused', true]);
		const stop = t.events.find((x) => x.id === 'couchette:stop');
		expect(stop?.kind === 'stop' && [stop.by, stop.hooks]).toEqual(['you', undefined]);
		expect(toolAt(t, 'readMigration')?.status).toBe('ran');
	});

	it('smallWindow: the compaction drops the fares rule, and reading src/fares.ts loads it again', () => {
		const t = play(presets.find((p) => p.id === 'smallWindow')!);
		const c = t.events.find((e) => e.kind === 'compact')!;
		expect(c.kind === 'compact' && c.dropped).toContain(`${ROOT}/.claude/rules/fares.md`);
		expect(toolAt(t, 'readFares2')!.memory.map((m) => m.path)).toEqual([
			`${ROOT}/.claude/rules/fares.md`
		]);
	});

	it('hookBlocksPush: Claude says it didn’t push', () => {
		const t = play(presets.find((p) => p.id === 'hookBlocksPush')!);
		const i = t.events.findIndex((e) => e.id === 'push');
		expect(t.events[i + 1].id).toBe('pushRefused');
	});
});
