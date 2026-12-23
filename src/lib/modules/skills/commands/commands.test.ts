// Pins what skills/commands claims, through sim/commands.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getModule } from '#lib/modules/registry.ts';
import { commands, findCommand } from '#lib/sim/commands/catalog.ts';
import { menu, submit } from '#lib/sim/commands/menu.ts';
import { purpose, samples, terminal, tries } from './examples.ts';

const content = (path: string, lang: string) =>
	readFileSync(resolve(import.meta.dirname, '../..', path, `content.${lang}.md`), 'utf8');

describe('skills/commands', () => {
	it('every command has a purpose line', () => {
		expect(commands.filter((c) => !purpose[c.name]).map((c) => c.name)).toEqual([]);
	});

	it('“a dozen commands”: each met command is in its module’s text, in both languages', () => {
		const met = commands.filter((c) => c.met);
		expect(met.length).toBeGreaterThanOrEqual(12);
		for (const c of met) {
			const [chapter, slug] = c.met!.split('/');
			expect(getModule(chapter, slug), c.met).toBeDefined();
			for (const lang of ['en', 'de'])
				expect(content(c.met!, lang), `/${c.name} in ${c.met} (${lang})`).toContain(`/${c.name}`);
		}
	});

	it('the intro: arguments after the name, and a command only at the start', () => {
		expect(submit('/compact keep the fare decisions')).toMatchObject({
			command: { name: 'compact' },
			args: 'keep the fare decisions'
		});
		expect(submit('please /compact').type).toBe('prompt');
	});

	it('/code-review and /doctor are bundled skills', () => {
		expect(findCommand('code-review')!.kind).toBe('skill');
		expect(findCommand('doctor')!.kind).toBe('skill');
	});

	it('the samples', () => {
		const out = Object.fromEntries(samples.map((x) => [x, submit(x)]));
		expect(out['/new']).toMatchObject({ type: 'run', command: { name: 'clear' }, via: 'alias' });
		expect(out['/adddir']).toMatchObject({ command: { name: 'add-dir' }, via: 'highlight' });
		expect(out['/review 12']).toMatchObject({ command: { name: 'code-review' }, args: '12' });
		expect(out['/clera'].type).toBe('unknown');
		expect(out['/heapd']).toEqual({ type: 'unknown', token: 'heapd', close: [] });
		expect(out['/heapdump']).toMatchObject({ type: 'run', command: { name: 'heapdump' } });
		expect(out['please /compact']).toMatchObject({ type: 'prompt', mentions: { name: 'compact' } });
	});

	it('terminal task: /clera highlights nothing and lists /clear; /new highlights /clear', () => {
		const typo = menu(terminal.line.slice(1));
		expect(typo.highlighted).toBeUndefined();
		expect(typo.items.map((i) => i.command.name)).toContain('clear');
		expect(menu('new').highlighted!.command.name).toBe('clear');
	});

	it('try 1: /undo runs /rewind', () => {
		expect(submit(tries.undo)).toMatchObject({ type: 'run', command: { name: 'rewind' } });
	});

	it('try 2: while Claude responds, /context waits and /status runs at once', () => {
		expect(submit(tries.queued, true)).toMatchObject({ when: 'queued' });
		expect(submit(tries.immediate, true)).toMatchObject({ when: 'now' });
	});

	it('try 3: please /compact is a prompt, nothing is compacted', () => {
		expect(submit(tries.inside).type).toBe('prompt');
	});
});
