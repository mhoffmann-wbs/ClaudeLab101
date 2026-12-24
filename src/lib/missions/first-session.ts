// Chapter 2 missions: your first session (the rules your answers leave behind).
// Docs behind the goals: permissions#manage-permissions ("Yes, don't ask again" saves an allow rule
// to the local settings file), permissions#wildcard-patterns, permissions#read-only-commands (git
// status needs no rule), permissions#permission-rule-syntax (ask rules beat allow rules).
import { referenceSetup } from '#lib/lab/setup.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import type { Mission } from './types.ts';

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

/** Two weeks of answers and quick edits. */
const local = String.raw`{
  "permissions": {
    "allow": [
      "Bash(git *)",
      "Bash(rm *)",
      "Bash(npm run *)"
    ]
  }
}`;

const tidyLocal: Mission = {
	id: 'first-session-tidy-answers',
	chapter: 'first-session',
	title: { en: 'Tidy up your answers', de: 'Deine Antworten aufräumen' },
	story: {
		en: `Two weeks of “Yes, don't ask again” and a few rules you typed in a hurry: your \`.claude/settings.local.json\` now lets more through than you meant. Yesterday Claude pushed a branch without asking, and \`Bash(rm *)\` would let it delete anything.

Narrow the rules. Claude should still commit and delete the local database, \`data/sleeper.db\`, without asking; a push and any other \`rm\` ask you again.`,
		de: `Zwei Wochen „Ja, nicht mehr fragen“ und ein paar Regeln, die du in Eile getippt hast: Deine \`.claude/settings.local.json\` lässt jetzt mehr durch, als du wolltest. Gestern hat Claude einen Branch gepusht, ohne zu fragen, und \`Bash(rm *)\` würde es alles löschen lassen.

Mach die Regeln enger. Claude soll weiter committen und die lokale Datenbank \`data/sleeper.db\` löschen dürfen, ohne zu fragen; ein Push und jedes andere \`rm\` fragen dich wieder.`
	},
	start: () => {
		const s = referenceSetup();
		s.settings.local = local;
		return s;
	},
	open: 'settings:local',
	goals: [
		{
			id: 'push',
			label: { en: '`git push origin main` asks you', de: '`git push origin main` fragt dich' },
			check: { kind: 'call', call: bash('git push origin main'), decision: 'ask' }
		},
		{
			id: 'commit',
			label: {
				en: '`git commit -m "Couchette fares"` runs',
				de: '`git commit -m "Couchette fares"` läuft'
			},
			check: { kind: 'call', call: bash('git commit -m "Couchette fares"'), decision: 'allow' }
		},
		{
			id: 'status',
			label: { en: '`git status` runs', de: '`git status` läuft' },
			check: { kind: 'call', call: bash('git status'), decision: 'allow' }
		},
		{
			id: 'rmDb',
			label: { en: '`rm data/sleeper.db` runs', de: '`rm data/sleeper.db` läuft' },
			check: { kind: 'call', call: bash('rm data/sleeper.db'), decision: 'allow' }
		},
		{
			id: 'rmSrc',
			label: { en: '`rm -rf src` asks you', de: '`rm -rf src` fragt dich' },
			check: { kind: 'call', call: bash('rm -rf src'), decision: 'ask' }
		},
		{
			id: 'migrate',
			label: { en: '`npm run db:migrate` asks you', de: '`npm run db:migrate` fragt dich' },
			check: { kind: 'call', call: bash('npm run db:migrate'), decision: 'ask' }
		}
	],
	hints: [
		{
			en: 'A rule ending in ` *` matches every command that starts that way: `Bash(git *)` covers `git push`, `Bash(rm *)` every `rm`.',
			de: 'Eine Regel, die auf ` *` endet, passt auf jeden Befehl, der so anfängt: `Bash(git *)` deckt `git push` ab, `Bash(rm *)` jedes `rm`.'
		},
		{
			en: '`git status` is read-only and needs no rule. Write the commands you mean: `Bash(git commit *)`, and `Bash(rm data/sleeper.db)` without a wildcard.',
			de: '`git status` ist nur lesend und braucht keine Regel. Schreib die Befehle, die du meinst: `Bash(git commit *)` und `Bash(rm data/sleeper.db)` ohne Platzhalter.'
		},
		{
			en: '`npm run db:migrate` asks already: the project’s ask rule beats your local allow. `Bash(npm run *)` can stay or go.',
			de: '`npm run db:migrate` fragt schon: Die Ask-Regel des Projekts schlägt dein lokales Allow. `Bash(npm run *)` kann bleiben oder gehen.'
		}
	],
	solution: {
		'settings:local': String.raw`{
  "permissions": {
    "allow": [
      "Bash(git commit *)",
      "Bash(rm data/sleeper.db)",
      "Bash(npm run *)"
    ]
  }
}`
	},
	success: {
		en: 'Your answers now cover what you meant and nothing more. A deny rule would have stopped the push too, but then Claude couldn’t push even when you ask it to. When you answer “Yes, don’t ask again”, look at the rule the prompt offers to save: it can be wider than the command you’re approving.',
		de: 'Deine Antworten decken jetzt ab, was du gemeint hast, und nicht mehr. Eine Deny-Regel hätte den Push auch gestoppt, aber dann könnte Claude nicht einmal pushen, wenn du darum bittest. Wenn du „Ja, nicht mehr fragen“ antwortest, sieh dir die Regel an, die die Abfrage speichern will: Sie kann weiter sein als der Befehl, den du freigibst.'
	}
};

export default [tidyLocal];
