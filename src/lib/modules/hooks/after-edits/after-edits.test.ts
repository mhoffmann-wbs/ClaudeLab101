// Pins what the module claims about the session with and without each hook, through sim/session.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TraceEvent } from '#lib/sim/session/run.ts';
import { settings, variants } from './examples.ts';
import { play } from './play.ts';

type Of<K extends TraceEvent['kind']> = Extract<TraceEvent, { kind: K }>;
const ids = (events: TraceEvent[]) => events.filter((e) => e.kind !== 'start').map((e) => e.id);
const byId = <K extends TraceEvent['kind']>(events: TraceEvent[], kind: K, id: string) =>
	events.find((e) => e.kind === kind && e.id === id) as Of<K> | undefined;
const variant = (id: string) => play(variants.find((v) => v.id === id)!.events);

describe('hooks/after-edits', () => {
	it('starts the terminal task with the same hooks as the lesson', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab/after-edits.json');
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(settings));
	});

	it('no hooks: Claude says it is done, and the broken test stays broken', () => {
		const t = variant('none');
		expect(ids(t.events)).toEqual([
			'couchette',
			'readFares',
			'editFares',
			'done',
			'couchette:stop'
		]);
	});

	it('PostToolUse: the failure comes back with the edit, and Claude fixes the test before it is done', () => {
		const t = variant('post');
		expect(ids(t.events)).toEqual([
			'couchette',
			'readFares',
			'editFares',
			'readTest',
			'editTest',
			'done',
			'couchette:stop'
		]);
		const edit = byId(t.events, 'tool', 'editFares')!;
		expect(edit.post?.effect.reasons[0]).toMatch(/couchettes have no fare yet/);
		expect(byId(t.events, 'tool', 'editTest')!.post?.effect.blocked).toBe(false);
		// The read of the test file runs no hook: the matcher is Edit|Write.
		expect(byId(t.events, 'tool', 'readTest')!.post?.selection.runs).toEqual([]);
	});

	it('Stop: Claude says it is done, the Stop hook blocks, and Claude fixes the test then', () => {
		const t = variant('stop');
		expect(ids(t.events)).toEqual([
			'couchette',
			'readFares',
			'editFares',
			'done',
			'couchette:stop',
			'readTest2',
			'editTest2',
			'fixedAfterStop'
		]);
		const stop = byId(t.events, 'stop', 'couchette:stop')!;
		expect([stop.continues, stop.hooks?.effect.reasons[0]]).toEqual([
			true,
			expect.stringMatching(/couchettes have no fare yet/)
		]);
	});

	it('both: the PostToolUse hook catches it first, and the Stop hook lets Claude stop', () => {
		const t = variant('both');
		expect(ids(t.events)).toEqual([
			'couchette',
			'readFares',
			'editFares',
			'readTest',
			'editTest',
			'done',
			'couchette:stop'
		]);
		const stop = byId(t.events, 'stop', 'couchette:stop')!;
		expect([stop.continues, stop.hooks?.results.map((r) => r.exit)]).toEqual([false, [0]]);
	});

	it('the feedback reaches Claude as hook output in the context', () => {
		const e = byId(variant('post').events, 'tool', 'editFares')!;
		expect(e.items.some((i) => i.label === 'editFares:PostToolUse' && i.part === 'hook')).toBe(
			true
		);
	});

	it('every edit runs without a prompt in acceptEdits', () => {
		for (const v of variants)
			for (const e of play(v.events).events)
				if (e.kind === 'tool') expect(e.status, `${v.id} ${e.id}`).toBe('ran');
	});
});

describe('hooks/after-edits: TryThis', () => {
	it('with both hooks run-tests.ts runs three times: after each edit and at the end', () => {
		const t = variant('both');
		const runs = t.events.flatMap((e) =>
			e.kind === 'tool'
				? (e.post?.results ?? [])
				: e.kind === 'stop'
					? (e.hooks?.results ?? [])
					: []
		);
		expect(runs.map((r) => r.exit)).toEqual([2, 0, 0]);
	});
});
