// Chapter 7 missions: subagents.
// Docs behind the goals: sub-agents#supported-frontmatter-fields (`tools` allowlist,
// `disallowedTools` denylist, `model`), sub-agents#available-tools (without `tools` a subagent
// inherits every tool of the main session), sub-agents#choose-a-model (an alias resolves to its
// model), sub-agents#choose-the-subagent-scope (project agents in `.claude/agents/`).
import { referenceSetup, ROOT } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

export const REVIEWER = `${ROOT}/.claude/agents/fare-reviewer.md`;

const body = `You review fare changes in the sleeper repo. Check that prices stay integer cents, that every cabin
class a route sells has a fare, and that the surcharges in src/legacy/tariff.cjs still apply.
Report each problem with the file and line. Don't change any file.
`;

const start = `---
name: fare-reviewer
description: Reviews changes to fares and the legacy tariff. Use after editing src/fares.ts or src/legacy/.
---

${body}`;

const solution = `---
name: fare-reviewer
description: Reviews changes to fares and the legacy tariff. Use after editing src/fares.ts or src/legacy/.
tools: Read, Grep, Glob, Bash
model: sonnet
---

${body}`;

const readOnlyReviewer: Mission = {
	id: 'subagents-read-only-reviewer',
	chapter: 'subagents',
	title: { en: 'A reviewer that can’t edit', de: 'Ein Reviewer, der nicht ändern kann' },
	story: {
		en: `The \`fare-reviewer\` subagent says “Don't change any file” in its prompt, and twice it has “fixed” a fare anyway. A prompt asks; the tool list decides. Change \`.claude/agents/fare-reviewer.md\` so the reviewer can read and search the code and run \`git diff\` through Bash, but can't edit or write files.

Reviews don't need the biggest model either: your sessions run on Opus 5.6, and the reviewer should run on Sonnet 5.6.`,
		de: `Der Subagent \`fare-reviewer\` sagt in seinem Prompt „Don't change any file“, und zweimal hat er trotzdem einen Tarif „repariert“. Ein Prompt bittet; die Tool-Liste entscheidet. Ändere \`.claude/agents/fare-reviewer.md\` so, dass der Reviewer den Code lesen und durchsuchen und über Bash \`git diff\` ausführen kann, aber keine Dateien bearbeiten oder schreiben.

Reviews brauchen auch nicht das größte Modell: Deine Sitzungen laufen auf Opus 5.6, und der Reviewer soll auf Sonnet 5.6 laufen.`
	},
	start: () => {
		const s = referenceSetup();
		s.files = { [REVIEWER]: start };
		return s;
	},
	open: `file:${REVIEWER}`,
	goals: [
		{
			id: 'read',
			label: {
				en: '`fare-reviewer` can use Read, Grep and Glob',
				de: '`fare-reviewer` kann Read, Grep und Glob nutzen'
			},
			check: { kind: 'agent', name: 'fare-reviewer', has: ['Read', 'Grep', 'Glob'] }
		},
		{
			id: 'bash',
			label: { en: 'It can use Bash', de: 'Er kann Bash nutzen' },
			check: { kind: 'agent', name: 'fare-reviewer', has: ['Bash'] }
		},
		{
			id: 'noEdit',
			label: {
				en: 'It can’t use Edit, Write or NotebookEdit',
				de: 'Er kann Edit, Write und NotebookEdit nicht nutzen'
			},
			check: { kind: 'agent', name: 'fare-reviewer', lacks: ['Edit', 'Write', 'NotebookEdit'] }
		},
		{
			id: 'model',
			label: {
				en: 'It runs on Sonnet 5.6 while your session runs on Opus 5.6',
				de: 'Er läuft auf Sonnet 5.6, während deine Sitzung auf Opus 5.6 läuft'
			},
			check: {
				kind: 'agent',
				name: 'fare-reviewer',
				parent: 'claude-opus-5-6',
				model: 'claude-sonnet-5-6'
			}
		}
	],
	hints: [
		{
			en: 'Without a `tools` field a subagent gets every tool your session has, Edit and Write included.',
			de: 'Ohne ein Feld `tools` bekommt ein Subagent jedes Tool deiner Sitzung, Edit und Write eingeschlossen.'
		},
		{
			en: '`tools: Read, Grep, Glob, Bash` lists what it may use; `disallowedTools: Edit, Write, NotebookEdit` would remove tools instead and keep the rest.',
			de: '`tools: Read, Grep, Glob, Bash` zählt auf, was er nutzen darf; `disallowedTools: Edit, Write, NotebookEdit` würde stattdessen Tools entfernen und den Rest behalten.'
		},
		{
			en: 'Without `model` the subagent inherits your session’s model. `model: sonnet` picks Sonnet 5.6.',
			de: 'Ohne `model` erbt der Subagent das Modell deiner Sitzung. `model: sonnet` wählt Sonnet 5.6.'
		}
	],
	solution: { [`file:${REVIEWER}`]: solution },
	success: {
		en: 'The reviewer now has no tool that edits a file, whatever its prompt or a request says. Bash is still there, so a `sed -i` could change a file: to rule that out as well, give the subagent `permissionMode: plan`, as the starter’s own `fare-reviewer` does, or leave Bash out.',
		de: 'Der Reviewer hat jetzt kein Tool mehr, das eine Datei bearbeitet, egal was sein Prompt oder eine Anfrage sagt. Bash ist noch da, also könnte ein `sed -i` eine Datei ändern: Um auch das auszuschließen, gib dem Subagenten `permissionMode: plan`, wie es der `fare-reviewer` im Starter tut, oder lass Bash weg.'
	}
};

export default [readOnlyReviewer];
