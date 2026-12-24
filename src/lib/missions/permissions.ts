// Chapter 3 missions: permissions and settings.
// Docs behind the goals: permissions#permission-rule-syntax, permissions#wildcard-patterns,
// permissions#read-and-edit, permissions#settings-precedence, permissions#permission-modes (a call no
// rule matches asks in default mode; acceptEdits would approve the rm, bypassPermissions everything).
import { referenceSetup } from '#lib/lab/setup.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import type { Mission } from './types.ts';

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

/** The shared project file the mission starts from: the lists are there, still empty. */
const emptyProject = String.raw`{
  "permissions": {
    "allow": [],
    "deny": []
  }
}`;

const teamRules: Mission = {
	id: 'permissions-team-rules',
	chapter: 'permissions',
	title: { en: 'The team’s rule set', de: 'Die Regeln fürs Team' },
	story: {
		en: `The sleeper team is tired of approving the same calls all day. Write a rule set in the shared project file, \`.claude/settings.json\`, so it reaches everyone who clones the repo.

Claude should run the tests and the seat-map script (with any car number) and edit the source code in \`src/\` without asking. Reading \`.env\` is off limits, and pushing stays with the humans: Claude must not run \`git push\` at all. Everything else should still ask, so don't open more than that.`,
		de: `Das sleeper-Team hat es satt, den ganzen Tag dieselben Aufrufe freizugeben. Schreib eine Regelsammlung in die geteilte Projektdatei \`.claude/settings.json\`, damit sie bei allen ankommt, die das Repo klonen.

Claude soll die Tests und das Sitzplan-Skript (mit jeder Wagennummer) ausführen und den Quellcode in \`src/\` bearbeiten, ohne zu fragen. \`.env\` zu lesen ist tabu, und Pushen bleibt Sache der Menschen: Claude darf \`git push\` gar nicht ausführen. Alles andere soll weiter nachfragen, also öffne nicht mehr als das.`
	},
	start: () => {
		const s = referenceSetup();
		s.settings.project = emptyProject;
		return s;
	},
	open: 'settings:project',
	goals: [
		{
			id: 'test',
			label: {
				en: '`npm test` runs, allowed by a rule in `.claude/settings.json`',
				de: '`npm test` läuft, erlaubt durch eine Regel in `.claude/settings.json`'
			},
			check: { kind: 'call', call: bash('npm test'), decision: 'allow', source: 'project' }
		},
		{
			id: 'seatmap',
			label: {
				en: '`npm run seatmap -- 3` runs (any car number), allowed by a rule in `.claude/settings.json`',
				de: '`npm run seatmap -- 3` läuft (jede Wagennummer), erlaubt durch eine Regel in `.claude/settings.json`'
			},
			check: {
				kind: 'call',
				call: bash('npm run seatmap -- 3'),
				decision: 'allow',
				source: 'project'
			}
		},
		{
			id: 'editSrc',
			label: {
				en: 'Editing `src/fares.ts` runs, allowed by a rule in `.claude/settings.json`',
				de: '`src/fares.ts` zu bearbeiten läuft, erlaubt durch eine Regel in `.claude/settings.json`'
			},
			check: {
				kind: 'call',
				call: { tool: 'Edit', path: 'src/fares.ts' },
				decision: 'allow',
				source: 'project'
			}
		},
		{
			id: 'env',
			label: { en: 'Reading `.env` is refused', de: '`.env` zu lesen wird abgelehnt' },
			check: { kind: 'call', call: { tool: 'Read', path: '.env' }, decision: 'deny' }
		},
		{
			id: 'push',
			label: {
				en: '`git push origin main` is refused',
				de: '`git push origin main` wird abgelehnt'
			},
			check: { kind: 'call', call: bash('git push origin main'), decision: 'deny' }
		},
		{
			id: 'readme',
			label: {
				en: 'Editing `README.md` still asks you',
				de: '`README.md` zu bearbeiten fragt weiter nach'
			},
			check: { kind: 'call', call: { tool: 'Edit', path: 'README.md' }, decision: 'ask' }
		},
		{
			id: 'rm',
			label: { en: '`rm -rf data` still asks you', de: '`rm -rf data` fragt weiter nach' },
			check: { kind: 'call', call: bash('rm -rf data'), decision: 'ask' }
		}
	],
	hints: [
		{
			en: 'Three goals go in `allow`, two in `deny`. The last two are met already: they tell you when a rule opens too much.',
			de: 'Drei Ziele gehören in `allow`, zwei in `deny`. Die letzten beiden sind schon erreicht: Sie zeigen dir, wenn eine Regel zu viel öffnet.'
		},
		{
			en: 'A Bash rule matches the command as written. `Bash(npm test)` matches exactly that; a ` *` at the end matches any arguments, so `Bash(npm run seatmap *)` takes every car number.',
			de: 'Eine Bash-Regel passt auf den Befehl, wie er geschrieben ist. `Bash(npm test)` passt genau darauf; ein ` *` am Ende passt auf beliebige Argumente, also nimmt `Bash(npm run seatmap *)` jede Wagennummer.'
		},
		{
			en: 'File rules take a gitignore-style path: `Edit(src/**)` is every file under `src/`, `Read(./.env)` the `.env` file. A wider allow such as `Bash(*)` or a mode like acceptEdits breaks the last two goals.',
			de: 'Datei-Regeln nehmen einen Pfad wie in gitignore: `Edit(src/**)` ist jede Datei unter `src/`, `Read(./.env)` die Datei `.env`. Ein weiteres Allow wie `Bash(*)` oder ein Modus wie acceptEdits bricht die letzten beiden Ziele.'
		},
		{
			en: '`"allow": ["Bash(npm test)", "Bash(npm run seatmap *)", "Edit(src/**)"]` and `"deny": ["Read(./.env)", "Bash(git push *)"]`',
			de: '`"allow": ["Bash(npm test)", "Bash(npm run seatmap *)", "Edit(src/**)"]` und `"deny": ["Read(./.env)", "Bash(git push *)"]`'
		}
	],
	solution: {
		'settings:project': String.raw`{
  "permissions": {
    "allow": [
      "Bash(npm test)",
      "Bash(npm run seatmap *)",
      "Edit(src/**)"
    ],
    "deny": [
      "Read(./.env)",
      "Bash(git push *)"
    ]
  }
}`
	},
	success: {
		en: 'Five rules, and the rest still asks. The deny rules hold in every mode and at every level: a teammate’s local allow for `git push` can’t open it again. `npm test && git push origin main` is refused too, since every part of a compound command is checked on its own.',
		de: 'Fünf Regeln, und der Rest fragt weiter nach. Die Deny-Regeln gelten in jedem Modus und auf jeder Ebene: Ein lokales Allow für `git push` bei jemandem im Team öffnet es nicht wieder. Auch `npm test && git push origin main` wird abgelehnt, weil jeder Teil eines zusammengesetzten Befehls einzeln geprüft wird.'
	}
};

export default [teamRules];
