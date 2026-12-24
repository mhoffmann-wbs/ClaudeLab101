// Pins what claude/tool-loop claims, through sim/session (play.ts) and against the starter repo:
// Claude's edits applied to a copy of it, and npm test run there.

import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { TraceEvent } from '#lib/sim/session/run.ts';
import { edits, outputs, phaseOf, settings, terminal } from './examples.ts';
import { play } from './play.ts';

const STARTER = resolve(import.meta.dirname, '../../../../../starter/sleeper');
type Tool = Extract<TraceEvent, { kind: 'tool' }>;
const tools = (events: TraceEvent[]) => events.filter((e): e is Tool => e.kind === 'tool');

describe('claude/tool-loop', () => {
	it('the terminal task starts with the lesson’s settings, in both texts', () => {
		const lab = JSON.parse(readFileSync(join(STARTER, 'lab/tool-loop.json'), 'utf8'));
		expect(lab).toEqual(JSON.parse(settings));
		for (const lang of ['en', 'de'])
			expect(readFileSync(resolve(import.meta.dirname, `content.${lang}.md`), 'utf8')).toContain(
				`start="${terminal.start}"`
			);
	});

	it('the question only gathers: two reads, then the answer; three requests, nothing changed', () => {
		const p = play('question');
		expect(tools(p.trace.events).map((e) => phaseOf[e.id])).toEqual(['gather', 'gather']);
		expect(p.requests).toBe(3);
		expect(p.changed).toEqual([]);
	});

	it('the change goes round: gather, act, verify (fails), act, verify (passes); seven requests', () => {
		const p = play('change');
		expect(tools(p.trace.events).map((e) => phaseOf[e.id])).toEqual([
			'gather',
			'gather',
			'act',
			'verify',
			'act',
			'verify'
		]);
		expect(outputs.test1.pass).toBe(false);
		expect(outputs.test2.pass).toBe(true);
		expect(p.requests).toBe(7);
		expect(p.changed).toEqual(['src/fares.ts', 'test/fares.test.ts']);
	});

	it('Claude asks for each call, Claude Code runs it: nothing prompts in acceptEdits with lab/tool-loop.json', () => {
		for (const e of tools(play('change').trace.events)) expect(e.status).toBe('ran');
	});

	it('each result goes back into the context before the next request', () => {
		const events = play('change').trace.events;
		for (const e of tools(events))
			expect(e.items.some((i) => i.label === `${e.id}:result` && i.part === 'toolResult')).toBe(
				true
			);
		const sizes = events.filter((e) => e.kind !== 'stop').map((e) => e.context.total);
		expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
	});

	it('try: Esc during the first test run cancels it; the fares edit stays, the test isn’t fixed, no Stop hooks', () => {
		const p = play('change', 'esc');
		expect(tools(p.trace.events).map((e) => [e.id, e.status])).toEqual([
			['readFares', 'ran'],
			['readTest', 'ran'],
			['editFares', 'ran'],
			['test1', 'canceled']
		]);
		expect(p.changed).toEqual(['src/fares.ts']);
		expect(p.trace.events.at(-1)).toMatchObject({ kind: 'stop', by: 'you' });
	});

	it('try: a queued message reaches Claude after the test run, in the same turn, and changes the test it writes', () => {
		const p = play('change', 'queue');
		const kinds = p.trace.events.map((e) => (e.kind === 'tool' ? e.id : e.kind));
		expect(kinds.slice(kinds.indexOf('test1'))).toEqual([
			'test1',
			'queued',
			'editTest',
			'test2',
			'say',
			'stop'
		]);
		expect(p.trace.events.filter((e) => e.kind === 'prompt')).toHaveLength(1);
		expect(p.trace.events.at(-1)).toMatchObject({ kind: 'stop', by: 'claude' });
		expect(p.changed).toEqual(['src/fares.ts', 'test/fares.test.ts']);
	});

	describe('the starter, for real', () => {
		const dir = mkdtempSync(join(tmpdir(), 'tool-loop-'));
		cpSync(STARTER, dir, { recursive: true, filter: (src) => !src.includes('/logs') });
		afterAll(() => rmSync(dir, { recursive: true, force: true }));
		const apply = (path: string, from: string, to: string) => {
			const file = join(dir, path);
			const text = readFileSync(file, 'utf8');
			expect(text).toContain(from);
			writeFileSync(file, text.replace(from, to));
		};
		const fareTests = () => {
			try {
				return {
					ok: true,
					out: execFileSync(process.execPath, ['--test', 'test/fares.test.ts'], {
						cwd: dir,
						encoding: 'utf8',
						stdio: 'pipe'
					})
				};
			} catch (err) {
				return { ok: false, out: String((err as { stdout: string }).stdout) };
			}
		};

		it('after the fares edit one test fails: couchettes have no fare yet', () => {
			apply(edits.fares.path, edits.fares.from, edits.fares.to);
			const r = fareTests();
			expect(r.ok).toBe(false);
			expect(r.out).toMatch(/✖ couchettes have no fare yet/);
			expect(r.out).toMatch(/Missing expected exception/);
			expect(r.out).toMatch(/ℹ fail 1/);
		});

		it('after the test edit everything passes; NT401 is €162.40, NT432 €131.60', () => {
			apply(edits.test.path, edits.test.from, edits.test.to);
			expect(fareTests()).toMatchObject({ ok: true });
			apply(edits.test.path, edits.test.to, edits.testNt432);
			const r = fareTests();
			expect(r.ok).toBe(true);
			expect(r.out).toMatch(/ℹ fail 0/);
		});
	});
});
