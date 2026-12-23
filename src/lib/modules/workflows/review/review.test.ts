// Pins what the module claims about the four lenses, through play.ts and sim/session/checkpoints.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { conversation, gitignore, lenses, rows } from './examples.ts';
import { cell, withStaged } from './play.ts';

describe('workflows/review', () => {
	it('uses the starter’s .gitignore', () => {
		const file = resolve(import.meta.dirname, '../../../../../starter/sleeper/.gitignore');
		expect(readFileSync(file, 'utf8').split('\n').filter(Boolean)).toEqual(gitignore);
	});

	it('every row’s label names the change it points at', () => {
		for (const r of rows) {
			const c = conversation.turns[r.turn].changes[r.at];
			expect(r.label.en, r.id).toContain(c.path);
		}
	});

	it('each lens sees or undoes the changes the text says', () => {
		for (const r of rows)
			for (const l of lenses) expect(cell(r, l).hit, `${r.id} ${l}`).toBe(r.expect[l]);
	});

	it('only the database escapes every lens: git ignores it and no file tool touched it', () => {
		const none = rows.filter((r) => lenses.every((l) => !cell(r, l).hit));
		expect(none.map((r) => r.id)).toEqual(['db']);
		expect(cell(none[0], 'codeReview').why).toBe('ignored');
	});

	it('rewind deletes the new file and takes your comment with Claude’s edit', () => {
		expect(
			cell(
				rows.find((r) => r.id === 'newFile')!,
				'rewind'
			).why
		).toBe('deleted');
		expect(
			cell(
				rows.find((r) => r.id === 'yours')!,
				'rewind'
			).why
		).toBe('restoredYours');
	});

	it('try 1: the review misses only the new file among Claude’s edits; git add makes it tracked', () => {
		const missed = rows.filter((r) => r.expect.turnView && !cell(r, 'codeReview').hit);
		expect(missed.map((r) => r.id)).toEqual(['newFile']);
		const staged = withStaged('src/cabinPick.ts');
		expect(cell(missed[0], 'codeReview', staged)).toEqual({ hit: true, why: 'tracked' });
	});

	it('try 2: the sed rename is in the review but in no turn view, and rewind leaves it', () => {
		for (const id of ['sedCabins', 'sedSeatmap']) {
			const r = rows.find((x) => x.id === id)!;
			expect([cell(r, 'turnView').hit, cell(r, 'codeReview').hit, cell(r, 'rewind').why]).toEqual([
				false,
				true,
				'stays'
			]);
		}
	});

	it('try 3: git restore undoes the sed rename, which rewind leaves (only Bash touched the files)', () => {
		const onlyGit = rows.filter((r) => cell(r, 'gitRestore').hit && !cell(r, 'rewind').hit);
		expect(onlyGit.map((r) => r.id)).toEqual(['sedCabins', 'sedSeatmap']);
		expect(onlyGit.map((r) => cell(r, 'rewind').why)).toEqual(['stays', 'stays']);
	});
});
