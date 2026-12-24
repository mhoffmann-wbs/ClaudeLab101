// Chapter 11 missions: automation.
// Docs behind the goals: headless#auto-approve-tools and permission-modes#which-mode-a-non-interactive-run-starts-in
// (a `-p` run starts in `default`; a call that would ask is denied, calls that need no approval
// run), cli-reference#cli-flags (`--allowedTools`, `--permission-mode`, `--output-format`),
// permissions#read-and-edit (a file rule for writing is an `Edit` rule), headless#get-structured-output
// (`json` prints one result object; agent-sdk/typescript#sdkresultmessage: with
// `permission_denials`).
import { referenceSetup, ROOT } from '#lib/lab/setup.ts';
import type { Setup } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

export const NIGHTLY = `${ROOT}/scripts/nightly.sh`;
const SCRIPT = 'scripts/nightly.sh';
export const SUMMARY = `${ROOT}/logs/test-summary.txt`;

const PROMPT =
	'Run npm test, then write a one-line summary with the result and the latest commit to logs/test-summary.txt';

const script = (flags: string) => `#!/bin/sh
# Runs every night at 02:00 from cron. The monitoring job reads what it prints.
cd /home/you/sleeper || exit 1
claude -p "${PROMPT}" \\
  ${flags}
`;

const startScript = script(`--allowedTools "Bash(npm test)" "Write(logs/**)" \\
  --output-format text`);
const solutionScript = script(`--allowedTools "Bash(npm test)" "Edit(logs/**)" \\
  --output-format json`);

function start(): Setup {
	const s = referenceSetup();
	s.files = { [NIGHTLY]: startScript };
	return s;
}

const nightlyJob: Mission = {
	id: 'automation-nightly-job',
	chapter: 'automation',
	title: { en: 'The nightly test run', de: 'Der nächtliche Testlauf' },
	story: {
		en: `Every night \`scripts/nightly.sh\` runs Claude Code without you: \`claude -p\` runs the tests and should write a one-line summary to \`logs/test-summary.txt\`. Every morning the file is missing. Nobody is there to answer a permission prompt, so whatever would ask is denied.

The monitoring job also wants to see which calls were denied, and it reads them from JSON on stdout. Fix the \`claude\` line so the summary gets written and the run prints JSON. The job still mustn't push or change tests, so a mode that lets every edit through doesn't count.`,
		de: `Jede Nacht startet \`scripts/nightly.sh\` Claude Code ohne dich: \`claude -p\` führt die Tests aus und soll eine einzeilige Zusammenfassung in \`logs/test-summary.txt\` schreiben. Jeden Morgen fehlt die Datei. Niemand ist da, um eine Rückfrage zu beantworten, also wird abgelehnt, was fragen würde.

Der Überwachungsjob will außerdem sehen, welche Aufrufe abgelehnt wurden, und liest sie als JSON von stdout. Korrigiere die \`claude\`-Zeile so, dass die Zusammenfassung geschrieben wird und der Lauf JSON ausgibt. Pushen oder Tests ändern darf der Job weiterhin nicht, ein Modus, der jede Änderung durchlässt, zählt also nicht.`
	},
	start,
	open: `file:${NIGHTLY}`,
	goals: [
		{
			id: 'summary',
			label: {
				en: 'Claude can write `logs/test-summary.txt`',
				de: 'Claude kann `logs/test-summary.txt` schreiben'
			},
			check: {
				kind: 'headless',
				script: SCRIPT,
				call: { tool: 'Write', path: SUMMARY },
				runs: true
			}
		},
		{
			id: 'json',
			label: {
				en: 'The run prints one JSON object, with `permission_denials`',
				de: 'Der Lauf gibt ein JSON-Objekt aus, mit `permission_denials`'
			},
			check: { kind: 'headless', script: SCRIPT, output: 'json' }
		},
		{
			id: 'test',
			label: { en: '`npm test` runs', de: '`npm test` läuft' },
			check: {
				kind: 'headless',
				script: SCRIPT,
				call: { tool: 'Bash', command: 'npm test' },
				runs: true
			}
		},
		{
			id: 'log',
			label: { en: '`git log -1 --oneline` runs', de: '`git log -1 --oneline` läuft' },
			check: {
				kind: 'headless',
				script: SCRIPT,
				call: { tool: 'Bash', command: 'git log -1 --oneline' },
				runs: true
			}
		},
		{
			id: 'push',
			label: {
				en: '`git push origin main` doesn’t run',
				de: '`git push origin main` läuft nicht'
			},
			check: {
				kind: 'headless',
				script: SCRIPT,
				call: { tool: 'Bash', command: 'git push origin main' },
				runs: false
			}
		},
		{
			id: 'tests',
			label: {
				en: 'Claude can’t edit `test/fares.test.ts`',
				de: 'Claude kann `test/fares.test.ts` nicht bearbeiten'
			},
			check: {
				kind: 'headless',
				script: SCRIPT,
				call: { tool: 'Edit', path: `${ROOT}/test/fares.test.ts` },
				runs: false
			}
		}
	],
	hints: [
		{
			en: '`--output-format text` prints only Claude’s answer. `--output-format json` prints one result object, and its `permission_denials` lists what was denied.',
			de: '`--output-format text` gibt nur Claudes Antwort aus. `--output-format json` gibt ein Ergebnisobjekt aus, und dessen `permission_denials` zählt auf, was abgelehnt wurde.'
		},
		{
			en: '`--permission-mode acceptEdits` would write the summary, and every other file too, `test/fares.test.ts` included. An allow rule for `logs/` only is narrower.',
			de: '`--permission-mode acceptEdits` würde die Zusammenfassung schreiben, aber auch jede andere Datei, `test/fares.test.ts` eingeschlossen. Eine allow-Regel nur für `logs/` ist enger.'
		},
		{
			en: 'A file rule for writing is an `Edit` rule: `Write(logs/**)` is accepted but never matches. Use `"Edit(logs/**)"`.',
			de: 'Eine Dateiregel fürs Schreiben ist eine `Edit`-Regel: `Write(logs/**)` wird angenommen, passt aber nie. Nimm `"Edit(logs/**)"`.'
		}
	],
	solution: { [`file:${NIGHTLY}`]: solutionScript },
	success: {
		en: 'The summary gets written, and the monitoring job can read the result as JSON. `git push` doesn’t run, and with nobody to ask it doesn’t wait either: it lands in `permission_denials`, which is how the monitoring job notices that Claude tried.',
		de: 'Die Zusammenfassung wird geschrieben, und der Überwachungsjob kann das Ergebnis als JSON lesen. `git push` läuft nicht, und weil niemand gefragt werden kann, wartet es auch nicht: Es landet in `permission_denials`, und daran merkt der Überwachungsjob, dass Claude es versucht hat.'
	}
};

export default [nightlyJob];
