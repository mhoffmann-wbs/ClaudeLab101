// Chapter 4 missions: memory and context.
// Docs behind the goals: memory#how-claude-md-files-load (the project CLAUDE.md loads at launch),
// memory#path-specific-rules (a rule with `paths` loads once Claude reads or edits a matching file;
// one without loads at launch).
import { referenceSetup, ROOT } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

const SEAT_MAPS = `
## Seat maps

- Seats count from 1 in each car: odd numbers at the window, even ones at the aisle.
- \`renderSeatMap\` output must stay 40 columns wide: the conductors read it on their handhelds.
- Couchette cars have no seat 0 and no seats above 36.
`;

/** The seat-map notes as a heading, wherever they end up. */
const seatMaps = /^#+\s*Seat maps/im;

const seatMapRule: Mission = {
	id: 'memory-seat-map-rule',
	chapter: 'memory',
	title: { en: 'Seat-map notes on demand', de: 'Sitzplan-Notizen bei Bedarf' },
	story: {
		en: `Someone added a section **Seat maps** to the project's \`CLAUDE.md\`. It's useful when Claude works on the seat maps, and dead weight in every other session: \`CLAUDE.md\` loads at launch, every time.

Move the section into \`.claude/rules/seatmap.md\` (it's there, still empty) and scope it, so the notes load once Claude reads or edits the seat-map code, its tests or the \`npm run seatmap\` script, and not before. The rest of \`CLAUDE.md\` stays where it is.`,
		de: `Jemand hat der \`CLAUDE.md\` des Projekts einen Abschnitt **Seat maps** hinzugefügt. Er hilft, wenn Claude an den Sitzplänen arbeitet, und ist in jeder anderen Sitzung Ballast: \`CLAUDE.md\` lädt beim Start, jedes Mal.

Verschieb den Abschnitt nach \`.claude/rules/seatmap.md\` (die Datei ist da, noch leer) und grenz ihn ein, damit die Notizen laden, sobald Claude den Sitzplan-Code, seine Tests oder das Skript \`npm run seatmap\` liest oder bearbeitet, und nicht vorher. Der Rest von \`CLAUDE.md\` bleibt, wo er ist.`
	},
	start: () => {
		const s = referenceSetup();
		s.memory[`${ROOT}/CLAUDE.md`] += SEAT_MAPS;
		s.memory[`${ROOT}/.claude/rules/seatmap.md`] = '';
		return s;
	},
	open: `memory:${ROOT}/CLAUDE.md`,
	goals: [
		{
			id: 'notAtLaunch',
			label: {
				en: 'At launch, the seat-map notes are not in context',
				de: 'Beim Start sind die Sitzplan-Notizen nicht im Kontext'
			},
			check: { kind: 'memory', text: seatMaps, loaded: false }
		},
		{
			id: 'src',
			label: {
				en: 'Once Claude reads `src/seatmap.ts`, they are',
				de: 'Sobald Claude `src/seatmap.ts` liest, sind sie es'
			},
			check: {
				kind: 'memory',
				after: { tool: 'Read', path: 'src/seatmap.ts' },
				text: seatMaps,
				loaded: true
			}
		},
		{
			id: 'test',
			label: {
				en: 'Once Claude edits `test/seatmap.test.ts`, they are',
				de: 'Sobald Claude `test/seatmap.test.ts` bearbeitet, sind sie es'
			},
			check: {
				kind: 'memory',
				after: { tool: 'Edit', path: 'test/seatmap.test.ts' },
				text: seatMaps,
				loaded: true
			}
		},
		{
			id: 'script',
			label: {
				en: 'Once Claude reads `scripts/seatmap.ts`, they are',
				de: 'Sobald Claude `scripts/seatmap.ts` liest, sind sie es'
			},
			check: {
				kind: 'memory',
				after: { tool: 'Read', path: 'scripts/seatmap.ts' },
				text: seatMaps,
				loaded: true
			}
		},
		{
			id: 'fares',
			label: {
				en: 'After reading `src/fares.ts`, they still aren’t',
				de: 'Nach dem Lesen von `src/fares.ts` sind sie es weiterhin nicht'
			},
			check: {
				kind: 'memory',
				after: { tool: 'Read', path: 'src/fares.ts' },
				text: seatMaps,
				loaded: false
			}
		},
		{
			id: 'commands',
			label: {
				en: 'At launch, the **Commands** section of `CLAUDE.md` is in context',
				de: 'Beim Start ist der Abschnitt **Commands** aus `CLAUDE.md` im Kontext'
			},
			check: { kind: 'memory', text: /^#+\s*Commands/m, loaded: true }
		}
	],
	hints: [
		{
			en: 'A file in `.claude/rules/` without frontmatter loads at launch, like `CLAUDE.md`. Moving the section is half the job.',
			de: 'Eine Datei in `.claude/rules/` ohne Frontmatter lädt beim Start, wie `CLAUDE.md`. Den Abschnitt zu verschieben ist die halbe Arbeit.'
		},
		{
			en: 'A `paths` list in YAML frontmatter at the top of the rule makes it load only when Claude reads or edits a matching file. `.claude/rules/fares.md` in the editor shows the format.',
			de: 'Eine `paths`-Liste im YAML-Frontmatter oben in der Regel lässt sie nur laden, wenn Claude eine passende Datei liest oder bearbeitet. `.claude/rules/fares.md` im Editor zeigt das Format.'
		},
		{
			en: 'Paths are relative to the project and take globs: list the three files, or match them with one pattern such as `**/seatmap*.ts`. `src/**` would also catch `src/fares.ts`.',
			de: 'Pfade sind relativ zum Projekt und nehmen Globs: Zähl die drei Dateien auf oder triff sie mit einem Muster wie `**/seatmap*.ts`. `src/**` träfe auch `src/fares.ts`.'
		}
	],
	solution: {
		[`memory:${ROOT}/CLAUDE.md`]: referenceSetup().memory[`${ROOT}/CLAUDE.md`],
		[`memory:${ROOT}/.claude/rules/seatmap.md`]: `---
paths:
  - 'src/seatmap.ts'
  - 'scripts/seatmap.ts'
  - 'test/seatmap.test.ts'
---
${SEAT_MAPS}`
	},
	success: {
		en: 'The notes now cost nothing until they matter. `.claude/rules/fares.md` works the same way for the fare code: it isn’t in context at launch either, and loads once Claude opens `src/fares.ts`.',
		de: 'Die Notizen kosten jetzt nichts, bis sie gebraucht werden. `.claude/rules/fares.md` funktioniert für den Tarifcode genauso: Sie ist beim Start auch nicht im Kontext und lädt erst, wenn Claude `src/fares.ts` öffnet.'
	}
};

export default [seatMapRule];
