// Pins what prompting/plan-first claims, through sim/session and its checkpoints (play.ts) and against
// the starter repo: each version of Claude's code written to a copy of it, and its tests run there.

import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { rewindMenu } from '#lib/sim/session/checkpoints.ts';
import { toConversation, type TraceEvent } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';
import { approaches, paths, settings, terminal, versions, type Approach } from './examples.ts';
import { play, startFiles } from './play.ts';

const STARTER = resolve(import.meta.dirname, '../../../../../starter/sleeper');
type Tool = Extract<TraceEvent, { kind: 'tool' }>;
const tools = (a: Approach) =>
	play(a).runs.flatMap((r) => r.trace.events.filter((e): e is Tool => e.kind === 'tool'));
const header = (text: string) => /export const HEADER = '([^']+)'/.exec(text)![1].split(',');

describe('prompting/plan-first', () => {
	it('the terminal task starts with the lesson’s settings, in both texts', () => {
		const lab = JSON.parse(readFileSync(join(STARTER, 'lab/plan-first.json'), 'utf8'));
		expect(lab).toEqual(JSON.parse(settings));
		for (const lang of ['en', 'de'])
			expect(readFileSync(resolve(import.meta.dirname, `content.${lang}.md`), 'utf8')).toContain(
				`start="${terminal.start}"`
			);
	});

	it('nothing in the repo says the agencies parse six columns', () => {
		const agency = Object.keys(starterFiles).filter((p) => p.startsWith('tools/agency-export/'));
		for (const p of [...agency, 'README.md', 'CLAUDE.md'])
			expect(starterFiles[p]).not.toMatch(/six columns|6 columns|column count/i);
		expect(header(starterFiles[paths.EXPORT])).toHaveLength(6);
	});

	it('straight in: Claude adds two columns, so the CSV has eight', () => {
		expect(header(versions.exportColumns)).toEqual([
			'code',
			'route',
			'date',
			'class',
			'places',
			'total_eur',
			'base_eur',
			'surcharge_eur'
		]);
	});

	it('every approach ends with the same files: six columns and a second breakdown file', () => {
		for (const a of approaches)
			expect(play(a).files, a).toEqual({
				[paths.BOOKING]: versions.booking,
				[paths.EXPORT]: versions.exportSecond,
				[paths.TEST]: versions.testSecond
			});
		expect(header(versions.exportSecond)).toHaveLength(6);
		expect(versions.exportSecond).toContain('export function toBreakdownCsv');
	});

	it('correct: 12 requests, 5 edits, and the first attempt stays in the context', () => {
		const p = play('correct');
		expect([p.requests, p.edits, p.firstAttemptInContext]).toEqual([12, 5, true]);
		expect(p.runs).toHaveLength(1);
	});

	it('rewind: the menu offers the code options; it restores all three files and drops the attempt', () => {
		const p = play('rewind');
		const conv = toConversation(p.runs[0].script, p.runs[0].trace, startFiles);
		expect(rewindMenu(conv)[0].code).toBe(true);
		expect(p.gap).toEqual({
			kind: 'rewind',
			restored: [paths.BOOKING, paths.EXPORT, paths.TEST]
		});
		expect([p.requests, p.edits, p.firstAttemptInContext]).toEqual([16, 6, false]);
	});

	it('clear: the context starts empty, but the first attempt’s three files stay changed', () => {
		const p = play('clear');
		expect(p.gap?.kind).toBe('clear');
		expect(p.gap).toEqual({ kind: 'clear', kept: [paths.BOOKING, paths.EXPORT, paths.TEST] });
		expect([p.requests, p.edits, p.firstAttemptInContext]).toEqual([15, 5, false]);
		// Claude reads the eight columns it no longer remembers writing, and removes two.
		const second = p.runs[1].trace.events.filter((e): e is Tool => e.kind === 'tool');
		expect(second.map((e) => e.id)).not.toContain('editBooking');
	});

	it('plan: 10 requests, 3 edits, nothing edited before you say go', () => {
		const p = play('plan');
		expect([p.requests, p.edits, p.firstAttemptInContext]).toEqual([10, 3, false]);
		const turns = p.runs[0].trace.events.filter((e) => e.kind === 'prompt').map((e) => e.turn);
		const edits = tools('plan').filter((e) => e.call.tool === 'Edit');
		expect(edits.every((e) => e.turn === turns[2])).toBe(true);
		expect(Math.min(...approaches.map((a) => play(a).requests))).toBe(p.requests);
	});

	it('nothing prompts in acceptEdits with lab/plan-first.json', () => {
		for (const a of approaches) for (const e of tools(a)) expect(e.status, a).toBe('ran');
	});

	describe('the starter, for real', () => {
		const dir = mkdtempSync(join(tmpdir(), 'plan-first-'));
		cpSync(STARTER, dir, { recursive: true, filter: (src) => !src.includes('/logs') });
		afterAll(() => rmSync(dir, { recursive: true, force: true }));
		const write = (files: Record<string, string>) => {
			for (const [p, text] of Object.entries(files)) writeFileSync(join(dir, p), text);
		};
		// Not the upgrade test: it fails about one run in ten on purpose (PLAN.md, Phase 1).
		const run = () => {
			try {
				execFileSync(
					process.execPath,
					['--test', 'test/agency-export.test.ts', 'test/booking.test.ts', 'test/fares.test.ts'],
					{ cwd: dir, encoding: 'utf8', stdio: 'pipe' }
				);
				return true;
			} catch (err) {
				return String((err as { stdout: string }).stdout);
			}
		};

		it('the first attempt (eight columns) passes the tests: they can’t know about the agencies', () => {
			write({
				[paths.BOOKING]: versions.booking,
				[paths.EXPORT]: versions.exportColumns,
				[paths.TEST]: versions.testColumns
			});
			expect(run()).toBe(true);
		});

		it('the final version (six columns and a breakdown file) passes them too', () => {
			write({
				[paths.BOOKING]: versions.booking,
				[paths.EXPORT]: versions.exportSecond,
				[paths.TEST]: versions.testSecond
			});
			expect(run()).toBe(true);
		});
	});
});
