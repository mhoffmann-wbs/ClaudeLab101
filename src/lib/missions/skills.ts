// Chapter 6 missions: commands and skills.
// Docs behind the goals: skills#control-who-invokes-a-skill (`disable-model-invocation: true`: only
// you invoke it, and its description leaves Claude's context), skills#inject-dynamic-context
// (`` !`cmd` `` runs before Claude sees the skill), skills#when-an-injected-command-fails,
// skills#permission-checks-on-injected-commands (anything but allow aborts; `allowed-tools`
// pre-approves for the skill only).
import { referenceSetup, ROOT } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

export const FARE_CHECK = `${ROOT}/.claude/skills/fare-check/SKILL.md`;
const PATH = '.claude/skills/fare-check/SKILL.md';
const TESTS = 'node --test test/fares.test.ts';

const body = `## The change

!\`git diff -- src/fares.ts\`

## The fare tests

!\`${TESTS}\`

Review the change against the test results. Name each failing test and the line in
src/fares.ts it points to.
`;

const start = `---
description: Checks a fare change against the fare tests. Use after editing src/fares.ts.
---

${body}`;

const solution = `---
description: Checks a fare change against the fare tests. Use after editing src/fares.ts.
disable-model-invocation: true
allowed-tools: Bash(node --test *)
---

${body}`;

const fareCheck: Mission = {
	id: 'skills-fare-check',
	chapter: 'skills',
	title: { en: 'The /fare-check skill', de: 'Der Skill /fare-check' },
	story: {
		en: `Someone wrote \`.claude/skills/fare-check/SKILL.md\`: \`/fare-check\` should hand Claude the diff of \`src/fares.ts\` and the fare tests' results, both run before Claude sees the skill, so the review starts from facts. But every \`/fare-check\` aborts before Claude gets anything.

Make it run. The test command should run for the skill only: when Claude wants to run \`${TESTS}\` on its own, the team's settings keep asking. And the skill is for you: Claude shouldn't start it by itself.`,
		de: `Jemand hat \`.claude/skills/fare-check/SKILL.md\` geschrieben: \`/fare-check\` soll Claude den Diff von \`src/fares.ts\` und die Ergebnisse der Tarif-Tests übergeben, beides ausgeführt, bevor Claude den Skill sieht, damit das Review bei Fakten anfängt. Aber jedes \`/fare-check\` bricht ab, bevor Claude etwas bekommt.

Bring ihn zum Laufen. Der Testbefehl soll nur für den Skill laufen: Will Claude \`${TESTS}\` von sich aus ausführen, fragen die Einstellungen des Teams weiter nach. Und der Skill ist für dich: Claude soll ihn nicht selbst starten.`
	},
	start: () => {
		const s = referenceSetup();
		s.files = { [FARE_CHECK]: start };
		return s;
	},
	open: `file:${FARE_CHECK}`,
	goals: [
		{
			id: 'tests',
			label: {
				en: `\`/fare-check\` runs, with the output of \`${TESTS}\` in it`,
				de: `\`/fare-check\` läuft, mit der Ausgabe von \`${TESTS}\` darin`
			},
			check: { kind: 'skill', path: PATH, message: '/fare-check', runs: true, injects: TESTS }
		},
		{
			id: 'diff',
			label: {
				en: 'and with the output of `git diff -- src/fares.ts`',
				de: 'und mit der Ausgabe von `git diff -- src/fares.ts`'
			},
			check: {
				kind: 'skill',
				path: PATH,
				message: '/fare-check',
				runs: true,
				injects: 'git diff -- src/fares.ts'
			}
		},
		{
			id: 'notClaude',
			label: {
				en: 'For “Did my fare change break anything?”, Claude can’t start the skill',
				de: 'Bei „Hat meine Tarifänderung etwas kaputt gemacht?“ kann Claude den Skill nicht starten'
			},
			check: {
				kind: 'skill',
				path: PATH,
				message: 'Did my fare change break anything?',
				runs: false,
				refused: true
			}
		},
		{
			id: 'asks',
			label: {
				en: `Claude running \`${TESTS}\` itself still asks you`,
				de: `Führt Claude \`${TESTS}\` selbst aus, fragt es weiter nach`
			},
			check: { kind: 'call', call: { tool: 'Bash', command: TESTS }, decision: 'ask' }
		}
	],
	hints: [
		{
			en: 'An injected command never prompts: one that no rule allows aborts the whole skill. `git diff` is read-only and needs no rule; the test command does.',
			de: 'Ein eingebetteter Befehl fragt nie nach: Einer, den keine Regel erlaubt, bricht den ganzen Skill ab. `git diff` ist nur lesend und braucht keine Regel; der Testbefehl schon.'
		},
		{
			en: '`allowed-tools` in the skill’s frontmatter allows a tool while the skill is active, for example `allowed-tools: Bash(node --test *)`. An allow rule in `.claude/settings.json` would allow it for every call.',
			de: '`allowed-tools` im Frontmatter des Skills erlaubt ein Tool, solange der Skill aktiv ist, zum Beispiel `allowed-tools: Bash(node --test *)`. Eine Allow-Regel in `.claude/settings.json` würde es für jeden Aufruf erlauben.'
		},
		{
			en: '`disable-model-invocation: true` keeps the skill for you: Claude no longer sees its description and can’t start it.',
			de: '`disable-model-invocation: true` behält den Skill dir vor: Claude sieht seine Beschreibung nicht mehr und kann ihn nicht starten.'
		}
	],
	solution: { [`file:${FARE_CHECK}`]: solution },
	success: {
		en: '`/fare-check` now arrives with the diff and the test results already in it, and it costs no context until you use it: with `disable-model-invocation`, its description isn’t in Claude’s listing. A deny rule would still win over `allowed-tools`: with `Bash(node --test *)` in a deny list, the skill aborts again.',
		de: '`/fare-check` kommt jetzt mit Diff und Testergebnissen an, und er kostet keinen Kontext, bis du ihn nutzt: Mit `disable-model-invocation` steht seine Beschreibung nicht in Claudes Liste. Eine Deny-Regel würde `allowed-tools` trotzdem schlagen: Mit `Bash(node --test *)` in einer Deny-Liste bricht der Skill wieder ab.'
	}
};

export default [fareCheck];
