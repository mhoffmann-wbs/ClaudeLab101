// Pins what prompting/specific claims, through sim/session and sim/mentions (play.ts) and against the
// starter repo: Claude's edits applied to a copy of it, and its tests run there.

import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { prompts as toolLoopPrompts } from '#lib/modules/claude/tool-loop/examples.ts';
import type { TraceEvent } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';
import {
	FULL,
	edits,
	outputs,
	promptText,
	settings,
	terminal,
	type Parts,
	type Where
} from './examples.ts';
import { mention, play } from './play.ts';

const STARTER = resolve(import.meta.dirname, '../../../../../starter/sleeper');
type Tool = Extract<TraceEvent, { kind: 'tool' }>;
const tools = (events: TraceEvent[]) => events.filter((e): e is Tool => e.kind === 'tool');
const ids = (parts: Parts) => tools(play(parts).trace.events).map((e) => e.id);
const at = (where: Where): Parts => ({ ...FULL, where });
const rel = (p: string) => p.replace('/home/you/sleeper/', '').replace('/home/you/', '~/');

describe('prompting/specific', () => {
	it('the terminal task starts with the lesson’s settings, in both texts', () => {
		const lab = JSON.parse(readFileSync(join(STARTER, 'lab/specific.json'), 'utf8'));
		expect(lab).toEqual(JSON.parse(settings));
		for (const lang of ['en', 'de']) {
			const text = readFileSync(resolve(import.meta.dirname, `content.${lang}.md`), 'utf8');
			expect(text).toContain(`start="${terminal.start}"`);
		}
		expect(terminal.prompt).toBe(
			'Add couchette fares to @src/fares.ts at 14 cents per km, then run the tests.'
		);
	});

	it('all three parts with the path are claude/tool-loop’s prompt', () => {
		for (const lang of ['en', 'de'] as const)
			expect(promptText(at('path'), lang)).toBe(toolLoopPrompts.change[lang]);
	});

	it('where: without it Claude searches first; with the path it reads; with @ it does neither', () => {
		expect(ids(at('none')).slice(0, 2)).toEqual(['findFares', 'readFares']);
		expect(ids(at('path'))[0]).toBe('readFares');
		expect(ids(at('mention'))).not.toContain('readFares');
		expect(ids(at('mention'))).not.toContain('findFares');
		expect([at('none'), at('path'), at('mention')].map((p) => play(p).requests)).toEqual([8, 7, 6]);
	});

	it('the search finds three files that mention couchettes (grep on the starter)', () => {
		const found = Object.keys(starterFiles)
			.filter((p) => p.startsWith('src/') && starterFiles[p].includes('couchette'))
			.sort();
		expect(found.join('\n')).toBe(outputs.findFares.text);
	});

	it('@src/fares.ts: its contents come with your message, as many tokens as the Read returns', () => {
		const prompt = play(at('mention')).trace.events.find((e) => e.kind === 'prompt')!;
		if (prompt.kind !== 'prompt') throw new Error();
		const readResult = play(at('path'))
			.trace.events.at(-1)!
			.items.find((i) => i.label === 'readFares:result')!;
		expect(prompt.mentions).toMatchObject([{ kind: 'file', as: 'src/fares.ts' }]);
		expect(prompt.mentions[0].tokens).toBe(readResult.tokens);
		expect(prompt.items.some((i) => i.label === '@src/fares.ts')).toBe(true);
	});

	it('the fares rule loads at the Read with the path; with @ not with the mention, only at Claude’s first file call', () => {
		const loads = (parts: Parts) =>
			play(parts)
				.trace.events.filter((e) => (e.kind === 'tool' || e.kind === 'prompt') && e.memory.length)
				.map((e) => [e.id, (e as Tool).memory.map((m) => rel(m.path))]);
		expect(loads(at('path'))[0]).toEqual(['readFares', ['.claude/rules/fares.md']]);
		expect(loads(at('mention'))[0]).toEqual(['readTest', ['.claude/rules/fares.md']]);
		expect(loads({ ...FULL, check: false })[0]).toEqual(['editFares', ['.claude/rules/fares.md']]);
	});

	it('what: the rate isn’t in the repo, so without it Claude asks; nothing changes, no tests', () => {
		expect(starterFiles['src/fares.ts']).not.toMatch(/couchette:\s*\d/);
		const p = play({ ...FULL, what: false });
		expect(p.trace.events.filter((e) => e.kind === 'say').map((e) => e.id)).toEqual(['askRate']);
		expect(p.changed).toEqual([]);
		expect(p.tested).toBe(false);
	});

	it('check: without it Claude edits and stops; with it, red then green', () => {
		const unchecked = play({ ...FULL, check: false });
		expect(unchecked.changed).toEqual(['src/fares.ts']);
		expect(unchecked.tested).toBe(false);
		const checked = play(FULL);
		expect(checked.changed).toEqual(['src/fares.ts', 'test/fares.test.ts']);
		expect([outputs.test1.pass, outputs.test2.pass]).toEqual([false, true]);
	});

	it('nothing prompts in acceptEdits with lab/specific.json', () => {
		for (const where of ['none', 'path', 'mention'] as Where[])
			for (const e of tools(play(at(where)).trace.events)) expect(e.status).toBe('ran');
	});

	describe('what an @ brings in', () => {
		it('src/fares.ts: the contents, no instruction file', () => {
			const m = mention('src/fares.ts');
			expect(m.mention.kind).toBe('file');
			expect(m.memory).toEqual([]);
		});
		it('migrations/001_routes.sql: the contents and migrations/CLAUDE.md', () => {
			const m = mention('migrations/001_routes.sql');
			expect(m.mention.kind).toBe('file');
			expect(m.memory.map((x) => rel(x.path))).toEqual(['migrations/CLAUDE.md']);
		});
		it('src: a listing of its files and folders, not their contents', () => {
			expect(mention('src').mention).toMatchObject({
				kind: 'directory',
				listing: [
					'booking.ts',
					'cabins.ts',
					'db.ts',
					'fares.ts',
					'legacy/',
					'routes.ts',
					'seatmap.ts',
					'upgrade.ts'
				]
			});
		});
		it('.env: only the path, because of the Read deny rule', () => {
			expect(mention('.env').mention).toMatchObject({ kind: 'pathOnly', reason: 'denied' });
		});
		it('CLAUDE_CODE_DISABLE_FILE_MENTIONS from your shell or user settings: only the path; in the project settings: ignored', () => {
			expect(mention('src/fares.ts', 'shell').mention.reason).toBe('disabled');
			expect(mention('src/fares.ts', 'user').mention.reason).toBe('disabled');
			expect(mention('src/fares.ts', 'project').mention.kind).toBe('file');
			expect(mention('src', 'user').mention.reason).toBe('disabled');
		});
	});

	describe('the starter, for real', () => {
		const dir = mkdtempSync(join(tmpdir(), 'specific-'));
		cpSync(STARTER, dir, { recursive: true, filter: (src) => !src.includes('/logs') });
		afterAll(() => rmSync(dir, { recursive: true, force: true }));
		const apply = (path: string, from: string, to: string) => {
			const file = join(dir, path);
			const text = readFileSync(file, 'utf8');
			expect(text).toContain(from);
			writeFileSync(file, text.replace(from, to));
		};
		// The fares tests only: the starter's upgrade test fails about one run in ten on purpose
		// (PLAN.md, Phase 1), and the fares edit doesn't touch it. A failing fares test fails npm test.
		const fareTests = () => {
			try {
				execFileSync(process.execPath, ['--test', 'test/fares.test.ts'], {
					cwd: dir,
					encoding: 'utf8',
					stdio: 'pipe'
				});
				return { ok: true, out: '' };
			} catch (err) {
				return { ok: false, out: String((err as { stdout: string }).stdout) };
			}
		};

		it('without the check: after the fares edit npm test fails, and Claude never saw it', () => {
			apply(edits.fares.path, edits.fares.from, edits.fares.to);
			const r = fareTests();
			expect(r.ok).toBe(false);
			expect(r.out).toMatch(/✖ couchettes have no fare yet/);
			expect(r.out).toMatch(/ℹ fail 1/);
		});

		it('with the check: after the test edit the fares tests pass', () => {
			apply(edits.test.path, edits.test.from, edits.test.to);
			expect(fareTests()).toMatchObject({ ok: true });
		});
	});
});
