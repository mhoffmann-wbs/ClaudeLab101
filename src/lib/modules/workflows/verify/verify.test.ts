// Pins what the module claims, through sim/session and against the starter repo itself.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TraceEvent } from '#lib/sim/session/run.ts';
import { checks, outputs, settings, type Check } from './examples.ts';
import { play, promptCount } from './play.ts';

const tools = (events: TraceEvent[]) => events.filter((e) => e.kind === 'tool').map((e) => e.id);
const testRuns = (check: Check) => tools(play(check, true).events).filter((id) => id in outputs);

describe('workflows/verify', () => {
	it('starts the terminal task with the same settings as the lesson', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab/verify.json');
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(settings));
	});

	it('the starter has the bug: with bed 4-01-1 sold, a couple gets beds in two cabins', () => {
		// Run in Node, as Claude would: the starter isn't part of the app's type check.
		const places = execFileSync(
			process.execPath,
			[
				'--input-type=module',
				'-e',
				`import { createBooking } from './src/booking.ts';
				const b = createBooking({ routeId: 'NT401', travelDate: new Date('2027-03-10'), cls: 'sleeper', passengers: 2 }, new Set(['4-01-1']), 1);
				console.log(JSON.stringify(b.places));`
			],
			{ cwd: resolve(import.meta.dirname, '../../../../../starter/sleeper'), encoding: 'utf8' }
		);
		expect(JSON.parse(places)).toEqual(['4-01-2', '4-02-1']);
		// …which is what the red run in the lesson shows as `actual`.
		expect(outputs.testRed.text).toContain("[ '4-01-2', '4-02-1' ]");
	});

	it('every call runs in acceptEdits; only npm test depends on the allow rule', () => {
		for (const c of checks) {
			const t = play(c, true);
			const calls = t.events.filter((e) => e.kind === 'tool');
			expect(
				calls.every((e) => e.kind === 'tool' && e.status === 'ran'),
				c
			).toBe(true);
		}
	});

	it('no check: Claude never runs the tests', () => {
		expect(testRuns('none')).toEqual([]);
	});

	it('run the tests: one run, and it passes', () => {
		expect(testRuns('run')).toEqual(['test']);
		expect(outputs.test.pass).toBe(true);
	});

	it('tests first: red, then green', () => {
		expect(testRuns('testFirst')).toEqual(['testRed', 'testGreen']);
		expect([outputs.testRed.pass, outputs.testGreen.pass]).toEqual([false, true]);
		const ids = tools(play('testFirst', true).events);
		expect(ids.indexOf('editTest')).toBeLessThan(ids.indexOf('editBooking'));
	});

	it('try 2: without the allow rule, Claude Code asks you once per test run', () => {
		expect(checks.map((c) => promptCount(play(c, false)))).toEqual([0, 1, 2]);
		expect(checks.map((c) => promptCount(play(c, true)))).toEqual([0, 0, 0]);
		const asked = play('testFirst', false).events.filter((e) => e.kind === 'tool' && e.prompt);
		expect(asked.map((e) => e.kind === 'tool' && e.call)).toEqual([
			{ tool: 'Bash', command: 'npm test' },
			{ tool: 'Bash', command: 'npm test' }
		]);
	});
});
