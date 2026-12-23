// sim/commands against the docs: commands (intro and #all-commands) and
// commands#how-the-command-menu-matches-what-you-type.

import { describe, expect, it } from 'vitest';
import { commands, findCommand } from './catalog.ts';
import { matchName, menu, submit } from './menu.ts';

const names = (q: string) => menu(q).items.map((i) => i.command.name);

describe('catalog (commands#all-commands)', () => {
	it('aliases from the docs’ table', () => {
		expect(findCommand('new')!.name).toBe('clear');
		expect(findCommand('reset')!.name).toBe('clear');
		expect(findCommand('review')!.name).toBe('code-review');
		expect(findCommand('undo')!.name).toBe('rewind');
		expect(findCommand('checkpoint')!.name).toBe('rewind');
		expect(findCommand('continue')!.name).toBe('resume');
		expect(findCommand('allowed-tools')!.name).toBe('permissions');
		expect(findCommand('cost')!.name).toBe('usage');
		expect(findCommand('quit')!.name).toBe('exit');
	});

	it('bundled skills are marked: /code-review and /doctor; /diff and /clear are built in', () => {
		expect(findCommand('code-review')!.kind).toBe('skill');
		expect(findCommand('doctor')!.kind).toBe('skill');
		expect(findCommand('diff')!.kind).toBe('builtin');
		expect(findCommand('clear')!.kind).toBe('builtin');
	});

	it('no name or alias appears twice', () => {
		const all = commands.flatMap((c) => [c.name, ...c.aliases]);
		expect(new Set(all).size).toBe(all.length);
	});
});

describe('menu (commands#how-the-command-menu-matches-what-you-type)', () => {
	it('/adddir highlights /add-dir: separators are ignored', () => {
		expect(menu('adddir').highlighted!.command.name).toBe('add-dir');
		expect(matchName('adddir', 'add-dir')).toBe('exact');
	});

	it('/new highlights /clear through its alias', () => {
		const m = menu('new');
		expect(m.highlighted!.command.name).toBe('clear');
		expect(m.highlighted!.via).toBe('new');
	});

	it('letters match from a word within a name', () => {
		expect(matchName('dir', 'add-dir')).toBe('word');
		expect(matchName('rev', 'code-review')).toBe('word');
		expect(names('dir')).toEqual(['add-dir']);
	});

	it('/rev: the alias review and the word in code-review and security-review', () => {
		expect(names('rev')).toEqual(['code-review', 'security-review']);
		expect(menu('rev').items[0].via).toBe('review');
	});

	it('after a typo nothing is highlighted, the close matches stay listed', () => {
		const m = menu('clera');
		expect(m.typo).toBe(true);
		expect(m.highlighted).toBeUndefined();
		expect(names('clera')).toEqual(['clear']);
	});

	it('a hidden command never shows for a partial name, only in full', () => {
		expect(menu('heapd').items).toEqual([]);
		expect(menu('heapd').typo).toBe(false);
		expect(names('heapdump')).toEqual(['heapdump']);
	});
});

describe('submit (commands intro)', () => {
	it('text after the command becomes its arguments', () => {
		expect(submit('/compact keep the fare decisions')).toMatchObject({
			type: 'run',
			command: { name: 'compact' },
			args: 'keep the fare decisions'
		});
	});

	it('an alias runs its command with the arguments', () => {
		expect(submit('/review 12')).toMatchObject({
			type: 'run',
			command: { name: 'code-review' },
			via: 'alias',
			args: '12'
		});
	});

	it('a command is only recognized at the start of the message', () => {
		const s = submit('please /compact now');
		expect(s.type).toBe('prompt');
		expect(s.type === 'prompt' && s.mentions?.name).toBe('compact');
	});

	it('Enter runs the highlighted suggestion', () => {
		expect(submit('/adddir')).toMatchObject({
			type: 'run',
			command: { name: 'add-dir' },
			via: 'highlight'
		});
		expect(submit('/new')).toMatchObject({ type: 'run', command: { name: 'clear' }, via: 'alias' });
	});

	it('after a typo, Enter reports Unknown command', () => {
		expect(submit('/clera')).toEqual({
			type: 'unknown',
			token: 'clera',
			close: [findCommand('clear')]
		});
	});

	it('the full name of a hidden command runs it', () => {
		expect(submit('/heapdump')).toMatchObject({ type: 'run', command: { name: 'heapdump' } });
		expect(submit('/heapd').type).toBe('unknown');
	});

	it('while Claude responds, commands wait for the turn; /status, /tasks and /usage run at once', () => {
		expect(submit('/context', true)).toMatchObject({ when: 'queued' });
		expect(submit('/model sonnet', true)).toMatchObject({ when: 'queued' });
		for (const c of ['/status', '/tasks', '/usage', '/cost']) {
			expect(submit(c, true)).toMatchObject({ when: 'now' });
		}
		expect(submit('/context', false)).toMatchObject({ when: 'now' });
	});
});
