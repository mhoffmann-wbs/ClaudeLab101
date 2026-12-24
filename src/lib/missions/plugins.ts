// Chapter 10 missions: plugins.
// Docs behind the goals: settings-reference#extraknownmarketplaces (the repository's file declares a
// marketplace for everyone who trusts the folder), settings-reference#enabledplugins and
// plugins/loading#find-where-a-plugin-is-enabled (per id the highest file that mentions it decides;
// no entry anywhere: off), plugins/loading#enabled-in-project-settings-but-not-installed (enabled
// in the project file, it loads once the plugin is installed on that machine),
// plugins/loading#plugins-and-marketplaces-that-arent-on-disk-at-session-start (a declared
// marketplace a machine doesn't know yet is cloned after the session starts).
import { referenceSetup } from '#lib/lab/setup.ts';
import type { Setup } from '#lib/lab/setup.ts';
import type { Machine, Mission } from './types.ts';

export const CABIN = 'cabin-tools@nighttrain-tools';
export const NOTES = 'quick-notes@my-tools';
const MARKET = 'nighttrain-tools';

/** Your machine: both marketplaces known, both plugins installed. */
export const YOURS: Machine = { known: [MARKET, 'my-tools'], installed: [CABIN, NOTES] };
/** A teammate's first session in a fresh clone. */
export const NEW_TEAMMATE: Machine = { teammate: true, known: [], installed: [] };
/** A teammate who has run `claude plugin install cabin-tools@nighttrain-tools --scope project`. */
export const TEAMMATE: Machine = { teammate: true, known: [MARKET], installed: [CABIN] };

const startUser = String.raw`{
  "spinnerTipsEnabled": false,
  "permissions": {
    "allow": ["Bash(git log *)"]
  },
  "extraKnownMarketplaces": {
    "nighttrain-tools": {
      "source": { "source": "github", "repo": "nighttrain/claude-plugins" }
    },
    "my-tools": {
      "source": { "source": "directory", "path": "/home/you/claude-plugins" }
    }
  },
  "enabledPlugins": {
    "cabin-tools@nighttrain-tools": true,
    "quick-notes@my-tools": true
  }
}`;

const startLocal = String.raw`{
  "enabledPlugins": {
    "cabin-tools@nighttrain-tools": false
  }
}
`;

const PROJECT_TAIL = '  "hooks": {';

function start(): Setup {
	const s = referenceSetup();
	s.settings.user = startUser;
	s.settings.local = startLocal;
	return s;
}

const solutionProject = start().settings.project!.replace(
	PROJECT_TAIL,
	`  "extraKnownMarketplaces": {
    "nighttrain-tools": {
      "source": { "source": "github", "repo": "nighttrain/claude-plugins" }
    }
  },
  "enabledPlugins": {
    "cabin-tools@nighttrain-tools": true
  },
${PROJECT_TAIL}`
);

const solutionLocal = String.raw`{
  "enabledPlugins": {}
}
`;

const forEveryone: Mission = {
	id: 'plugins-cabin-tools-for-everyone',
	chapter: 'plugins',
	title: { en: 'cabin-tools for the whole team', de: 'cabin-tools für das ganze Team' },
	story: {
		en: `You use the \`cabin-tools\` plugin from the team's \`nighttrain-tools\` marketplace every day: \`/cabin-tools:seat-map\` draws a coach. Your teammates don't have it, because the marketplace and the plugin are only in your \`~/.claude/settings.json\`, and nobody else reads that file.

Put them where a teammate's session finds them: the marketplace should register on their first start, and the plugin should load once they've installed it. Your own \`quick-notes\` plugin stays yours. And last week you switched \`cabin-tools\` off in \`.claude/settings.local.json\` to try something, so it doesn't even load for you right now.`,
		de: `Du nutzt das Plugin \`cabin-tools\` aus dem Marketplace \`nighttrain-tools\` des Teams jeden Tag: \`/cabin-tools:seat-map\` zeichnet einen Wagen. Dein Team hat es nicht, denn Marketplace und Plugin stehen nur in deiner \`~/.claude/settings.json\`, und die liest sonst niemand.

Trag sie dort ein, wo die Sitzung im Team sie findet: Der Marketplace soll sich beim ersten Start registrieren, und das Plugin soll laden, sobald es installiert ist. Dein eigenes Plugin \`quick-notes\` bleibt deins. Und letzte Woche hast du \`cabin-tools\` in \`.claude/settings.local.json\` ausgeschaltet, um etwas zu testen, also lädt es gerade nicht einmal bei dir.`
	},
	start,
	open: 'settings:project',
	goals: [
		{
			id: 'market',
			label: {
				en: 'In a teammate’s first session, `nighttrain-tools` registers, declared in `.claude/settings.json`',
				de: 'In der ersten Sitzung im Team registriert sich `nighttrain-tools`, eingetragen in `.claude/settings.json`'
			},
			check: {
				kind: 'plugin',
				machine: NEW_TEAMMATE,
				marketplace: MARKET,
				marketplaceStatus: 'registers',
				from: 'project'
			}
		},
		{
			id: 'teammate',
			label: {
				en: 'Once a teammate has installed `cabin-tools`, it loads for them',
				de: 'Sobald jemand im Team `cabin-tools` installiert hat, lädt es dort'
			},
			check: { kind: 'plugin', machine: TEAMMATE, id: CABIN, status: 'loads' }
		},
		{
			id: 'yours',
			label: {
				en: '`cabin-tools` loads in your sessions',
				de: '`cabin-tools` lädt in deinen Sitzungen'
			},
			check: { kind: 'plugin', machine: YOURS, id: CABIN, status: 'loads' }
		},
		{
			id: 'notes',
			label: {
				en: '`quick-notes` still loads in your sessions',
				de: '`quick-notes` lädt weiter in deinen Sitzungen'
			},
			check: { kind: 'plugin', machine: YOURS, id: NOTES, status: 'loads' }
		},
		{
			id: 'notesTeam',
			label: {
				en: 'For a teammate, `quick-notes` stays off: no team file enables it',
				de: 'Im Team bleibt `quick-notes` aus: Keine Datei des Teams schaltet es ein'
			},
			check: { kind: 'plugin', machine: TEAMMATE, id: NOTES, status: 'off' }
		}
	],
	hints: [
		{
			en: 'A teammate’s session reads the repo’s `.claude/settings.json`, not your `~/.claude/settings.json`. Copy the `nighttrain-tools` entry of `extraKnownMarketplaces` there.',
			de: 'Eine Sitzung im Team liest die `.claude/settings.json` des Repos, nicht deine `~/.claude/settings.json`. Kopiere den Eintrag `nighttrain-tools` aus `extraKnownMarketplaces` dorthin.'
		},
		{
			en: 'The marketplace alone switches nothing on: add `"enabledPlugins": { "cabin-tools@nighttrain-tools": true }` to the project file too, without `quick-notes`.',
			de: 'Der Marketplace allein schaltet nichts ein: Trag auch `"enabledPlugins": { "cabin-tools@nighttrain-tools": true }` in die Projektdatei ein, ohne `quick-notes`.'
		},
		{
			en: 'Per plugin, the highest file that mentions it decides, and `.claude/settings.local.json` ranks above the project file. Remove the `false` there.',
			de: 'Pro Plugin entscheidet die höchste Datei, die es erwähnt, und `.claude/settings.local.json` steht über der Projektdatei. Entferne dort das `false`.'
		}
	],
	solution: { 'settings:project': solutionProject, 'settings:local': solutionLocal },
	success: {
		en: 'Your teammates get the marketplace from the repo; the plugin still has to be installed on each machine, because the project file only switches it on. You can leave the two `cabin-tools` lines in your user file: the project file now says the same for this repo, and the user file still counts in your other projects.',
		de: 'Dein Team bekommt den Marketplace aus dem Repo; installiert werden muss das Plugin trotzdem auf jedem Rechner, denn die Projektdatei schaltet es nur ein. Die beiden `cabin-tools`-Zeilen in deiner Benutzerdatei kannst du stehen lassen: Die Projektdatei sagt für dieses Repo dasselbe, und in deinen anderen Projekten zählt weiter die Benutzerdatei.'
	}
};

export default [forEveryone];
