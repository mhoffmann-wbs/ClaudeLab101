// The captions: every event of every preset gets a title and a text in both languages, with no
// unfilled placeholder, and the reference session's key steps say what the trace says.

import { describe, expect, it } from 'vitest';
import { langs } from '#lib/i18n/langs.ts';
import { runSession } from '#lib/sim/session/run.ts';
import { caption, listOf } from './captions.ts';
import { allPresets, reference } from './presets.ts';
import { MODEL, script } from './script.ts';
import { text } from './text.ts';

const play = (p = reference) =>
	runSession(script, { setup: p.setup(), model: MODEL, answers: p.answers });

describe('explorer/captions', () => {
	it.each(allPresets.map((p) => [p.id, p] as const))(
		'%s: every event is worded in EN and DE',
		(_, p) => {
			const setup = p.setup();
			const t = play(p);
			for (const lang of langs)
				for (const e of t.events) {
					const c = caption(e, t, setup, lang);
					expect(c.title, e.id).not.toBe('');
					expect(c.text, e.id).not.toBe('');
					expect(c.text, `${e.id} ${lang}`).not.toMatch(/\{\w+\}|perm\.reason|lab\.reason/);
				}
		}
	);

	it('the reference session in English: start, the hook block, the prompt, the stop', () => {
		const setup = reference.setup();
		const t = play();
		const at = (id: string) =>
			caption(
				t.events.find((e) => e.id === id)!,
				t,
				setup,
				'en'
			);
		expect(at('start').text).toBe(
			'The session starts in default mode (no file sets a mode). Before you type, ~/.claude/CLAUDE.md, CLAUDE.md and .claude/rules/testing.md load into the context.'
		);
		expect(at('editTariff')).toMatchObject({
			title: 'Edit(src/legacy/tariff.cjs)',
			tone: 'critical'
		});
		expect(at('editTariff').text).toMatch(/^It doesn’t run\. A PreToolUse hook blocks/);
		expect(at('editTest').text).toMatch(/^Claude Code asks, you answer Yes, and it runs\./);
		expect(at('readFares').text).toMatch(/It loads \.claude\/rules\/fares\.md\.$/);
		expect(at('couchette:stop').text).toBe('Claude ends its turn. No Stop hook is configured.');
	});

	it('a compaction caption names the tokens and the trigger', () => {
		const p = allPresets.find((x) => x.id === 'smallWindow')!;
		const t = play(p);
		const c = t.events.find((e) => e.kind === 'compact')!;
		expect(caption(c, t, p.setup(), 'de').text).toMatch(/über dem Auslöser bei etwa 117\.000/);
	});

	it('lists read naturally', () => {
		expect(listOf('en', ['a', 'b', 'c'])).toBe('a, b and c');
		expect(listOf('de', ['a', 'b'])).toBe('a und b');
	});

	it('the German text has every key of the English', () => {
		const keys = (o: object, pre = ''): string[] =>
			Object.entries(o).flatMap(([k, v]) =>
				typeof v === 'object' ? keys(v, `${pre}${k}.`) : [`${pre}${k}`]
			);
		expect(keys(text.de).sort()).toEqual(keys(text.en).sort());
	});
});
