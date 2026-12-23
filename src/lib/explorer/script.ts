// The Session Explorer's Night Train session: three prompts and what Claude tries for each. The script
// fixes Claude's side (sim/session/run.ts); the setup and your answers decide what happens to it.
// Repo files are sized from the starter repo with sim/context's rough estimate; command output,
// Claude's texts and the log search are illustrative, like the docs' own table
// (context-window#what-the-timeline-shows). explorer.test.ts pins what the reference setup does.

import type { Localized } from '#lib/i18n/langs.ts';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import type { ClaudeStep, Script, ScriptTurn } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';

export const MODEL = 'claude-opus-5-5';

const size = (path: string) => estimateTokens(starterFiles[path]);
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

/** What you type, per turn. */
export const prompts: Record<string, Localized> = {
	couchette: {
		en: 'Add couchette fares at 14 cents per km, with the usual surcharges, then run the tests.',
		de: 'Füg Liegewagen-Tarife mit 14 Cent pro km hinzu, mit den üblichen Zuschlägen, und lass dann die Tests laufen.'
	},
	migrate: {
		en: 'Apply the migrations, then push main.',
		de: 'Spiel die Migrationen ein und push dann main.'
	},
	logs: {
		en: 'Group bookings on NT401 dropped in March. Go through the booking logs in logs/ and find out why.',
		de: 'Gruppenbuchungen auf NT401 sind im März eingebrochen. Geh die Buchungslogs in logs/ durch und finde heraus, warum.'
	}
};

/** What Claude writes, per text step. */
export const says: Record<string, Localized> = {
	legacyBlocked: {
		en: 'A hook stops edits in src/legacy/: other systems load that tariff. I’ll leave the surcharges there and add the couchette fare in src/fares.ts only.',
		de: 'Ein Hook verhindert Änderungen in src/legacy/: andere Systeme laden diesen Tarif. Ich lasse die Zuschläge dort und ergänze den Liegewagen-Tarif nur in src/fares.ts.'
	},
	couchetteDone: {
		en: 'Couchette fares are in: 14 cents per km, the legacy surcharges apply as for the other classes. All tests pass.',
		de: 'Liegewagen-Tarife sind drin: 14 Cent pro km, die Zuschläge aus dem alten Tarif gelten wie bei den anderen Klassen. Alle Tests laufen durch.'
	},
	pushRefused: {
		en: 'I didn’t push. The migrations are applied locally; push when you’re ready.',
		de: 'Ich habe nicht gepusht. Die Migrationen sind lokal eingespielt; push, wenn du so weit bist.'
	},
	migrateDone: {
		en: 'Both migrations are applied and main is pushed.',
		de: 'Beide Migrationen sind eingespielt, und main ist gepusht.'
	},
	logsFound: {
		en: 'From 3 March, every group quote for NT401 failed with “No fare for couchette yet”: the agency tool books groups into couchettes. That stopped once couchette fares went in.',
		de: 'Ab dem 3. März ist jedes Gruppenangebot für NT401 mit „No fare for couchette yet“ gescheitert: das Agentur-Tool bucht Gruppen in Liegewagen. Das hörte auf, als die Liegewagen-Tarife drin waren.'
	}
};

const step = (id: string, call: ToolCall, tokens: number, more: object = {}): ClaudeStep => ({
	kind: 'tool',
	id,
	call,
	result: { tokens },
	...more
});
const say = (id: string): ClaudeStep => ({
	kind: 'say',
	id,
	tokens: estimateTokens(says[id].en)
});
const turn = (id: string, steps: ClaudeStep[]): ScriptTurn => ({
	id,
	tokens: estimateTokens(prompts[id].en),
	steps
});

export const script: Script = {
	startup: [
		{ label: 'system', part: 'system', tokens: 4_200 },
		{ label: 'env', part: 'system', tokens: 280 },
		{ label: 'skills', part: 'tools', tokens: 450 }
	],
	summaryTokens: 2_000,
	turns: [
		turn('couchette', [
			step('readFares', { tool: 'Read', path: 'src/fares.ts' }, size('src/fares.ts')),
			step(
				'readTariff',
				{ tool: 'Read', path: 'src/legacy/tariff.cjs' },
				size('src/legacy/tariff.cjs')
			),
			step('editTariff', { tool: 'Edit', path: 'src/legacy/tariff.cjs' }, 300, {
				ifRefused: [say('legacyBlocked')]
			}),
			step('editFares', { tool: 'Edit', path: 'src/fares.ts' }, 300),
			step('editTest', { tool: 'Edit', path: 'test/fares.test.ts' }, 400),
			step('test', bash('npm test'), 1_200),
			say('couchetteDone')
		]),
		turn('migrate', [
			step(
				'readMigration',
				{ tool: 'Read', path: 'migrations/002_bookings.sql' },
				size('migrations/002_bookings.sql')
			),
			step('dbMigrate', bash('npm run db:migrate'), 150),
			step('push', bash('git push origin main'), 120, { ifRefused: [say('pushRefused')] }),
			say('migrateDone')
		]),
		turn('logs', [
			step('grepLogs', bash('grep -h NT401 logs/bookings-2026-03-*.log'), 150_000),
			step('readFares2', { tool: 'Read', path: 'src/fares.ts' }, size('src/fares.ts')),
			say('logsFound')
		])
	]
};

/** Every step id of the script, in order, with the turn it belongs to (ifRefused steps included). */
export function stepIds(): { id: string; turn: string }[] {
	const out: { id: string; turn: string }[] = [];
	const walk = (steps: ClaudeStep[], turn: string) =>
		steps.forEach((s) => {
			out.push({ id: s.id, turn });
			if (s.kind === 'tool' && s.ifRefused) walk(s.ifRefused, turn);
		});
	for (const t of script.turns) walk(t.steps, t.id);
	return out;
}
