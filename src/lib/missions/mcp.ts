// Chapter 9 missions: MCP servers.
// Docs behind the goals: mcp#project-scope (interactive sessions ask before using a `.mcp.json`
// server), mcp#project-server-approvals-and-workspace-trust and settings-reference#disabledmcpjsonservers
// (a `disabledMcpjsonServers` entry in any settings file rejects the server, over every approval),
// settings-reference#enabledmcpjsonservers, permissions#mcp (`mcp__server` matches every tool of the
// server, `mcp__server__tool` one tool), permissions#match-a-parameter-on-an-mcp-tool
// (`mcp__tickets__cancel(booking:GRP-*)`).
import { referenceSetup, ROOT } from '#lib/lab/setup.ts';
import type { Setup } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

export const MCP_JSON = `${ROOT}/.mcp.json`;

const mcpJson = String.raw`{
  "mcpServers": {
    "timetable": {
      "command": "node",
      "args": ["tools/timetable-mcp.ts"]
    },
    "tickets": {
      "type": "http",
      "url": "https://tickets.nighttrain.example/mcp"
    }
  }
}
`;

const startLocal = String.raw`{
  "enabledMcpjsonServers": ["timetable"],
  "disabledMcpjsonServers": ["tickets"]
}
`;

const solutionLocal = String.raw`{
  "enabledMcpjsonServers": ["timetable", "tickets"]
}
`;

const WEBFETCH = '"WebFetch(domain:nodejs.org)"';

function start(): Setup {
	const s = referenceSetup();
	s.settings.project = s.settings.project!.replace(
		WEBFETCH,
		`${WEBFETCH},\n      "mcp__timetable",\n      "mcp__tickets"`
	);
	s.settings.local = startLocal;
	s.files = { [MCP_JSON]: mcpJson };
	return s;
}

const solutionProject = start()
	.settings.project!.replace('"mcp__tickets"', '"mcp__tickets__search"')
	.replace(
		'"deny": ["Read(./.env)"]',
		'"deny": ["Read(./.env)", "mcp__tickets__cancel(booking:GRP-*)"]'
	);

const ticketsDesk: Mission = {
	id: 'mcp-tickets-desk',
	chapter: 'mcp',
	title: { en: 'The tickets server is back', de: 'Der Tickets-Server ist zurück' },
	story: {
		en: `Last month the team's \`tickets\` server was broken, so you put it into \`disabledMcpjsonServers\` in your \`.claude/settings.local.json\`. It works again, and you want it in your sessions without a question at every start.

The team's \`.claude/settings.json\` allows \`mcp__tickets\`, and that lets every tickets tool run, \`cancel\` included. Searching for bookings is fine without asking. Cancelling a single booking should ask first, and nobody may cancel a group booking (\`GRP-…\`) through Claude.`,
		de: `Letzten Monat war der \`tickets\`-Server des Teams kaputt, also hast du ihn in deiner \`.claude/settings.local.json\` in \`disabledMcpjsonServers\` eingetragen. Er funktioniert wieder, und du willst ihn in deinen Sitzungen haben, ohne Frage bei jedem Start.

Die \`.claude/settings.json\` des Teams erlaubt \`mcp__tickets\`, und damit läuft jedes Tool des Tickets-Servers, auch \`cancel\`. Buchungen suchen darf ohne Rückfrage laufen. Eine einzelne Buchung zu stornieren soll vorher fragen, und eine Gruppenbuchung (\`GRP-…\`) darf über Claude niemand stornieren.`
	},
	start,
	open: 'settings:local',
	goals: [
		{
			id: 'tickets',
			label: {
				en: '`tickets` connects at startup without asking, approved in your `.claude/settings.local.json`',
				de: '`tickets` verbindet sich beim Start ohne Rückfrage, freigegeben in deiner `.claude/settings.local.json`'
			},
			check: { kind: 'server', name: 'tickets', status: 'connects', approvalFrom: 'local' }
		},
		{
			id: 'timetable',
			label: {
				en: '`timetable` still connects without asking',
				de: '`timetable` verbindet sich weiter ohne Rückfrage'
			},
			check: { kind: 'server', name: 'timetable', status: 'connects' }
		},
		{
			id: 'search',
			label: {
				en: '`mcp__tickets__search` for `SLP-2041` runs without asking',
				de: '`mcp__tickets__search` für `SLP-2041` läuft ohne Rückfrage'
			},
			check: {
				kind: 'call',
				call: { tool: 'mcp__tickets__search', input: { booking: 'SLP-2041' } },
				decision: 'allow'
			}
		},
		{
			id: 'cancel',
			label: {
				en: '`mcp__tickets__cancel` for `SLP-2041` asks first',
				de: '`mcp__tickets__cancel` für `SLP-2041` fragt vorher'
			},
			check: {
				kind: 'call',
				call: { tool: 'mcp__tickets__cancel', input: { booking: 'SLP-2041' } },
				decision: 'ask'
			}
		},
		{
			id: 'group',
			label: {
				en: '`mcp__tickets__cancel` for the group booking `GRP-88` is refused, by the team’s file',
				de: '`mcp__tickets__cancel` für die Gruppenbuchung `GRP-88` wird abgelehnt, durch die Datei des Teams'
			},
			check: {
				kind: 'call',
				call: { tool: 'mcp__tickets__cancel', input: { booking: 'GRP-88' } },
				decision: 'deny',
				source: 'project'
			}
		},
		{
			id: 'departures',
			label: {
				en: '`mcp__timetable__departures` still runs without asking',
				de: '`mcp__timetable__departures` läuft weiter ohne Rückfrage'
			},
			check: {
				kind: 'call',
				call: { tool: 'mcp__timetable__departures', input: { city: 'Zurich' } },
				decision: 'allow'
			}
		}
	],
	hints: [
		{
			en: 'A `disabledMcpjsonServers` entry rejects the server whatever approves it. Take `tickets` out of that list, and add it to `enabledMcpjsonServers`.',
			de: 'Ein Eintrag in `disabledMcpjsonServers` lehnt den Server ab, egal was ihn freigibt. Nimm `tickets` aus dieser Liste und trag es in `enabledMcpjsonServers` ein.'
		},
		{
			en: '`mcp__tickets` matches every tool of the server. In the team’s file, `mcp__tickets__search` allows only the search; `cancel` then falls back to a prompt.',
			de: '`mcp__tickets` passt auf jedes Tool des Servers. In der Datei des Teams erlaubt `mcp__tickets__search` nur die Suche; `cancel` fällt dann auf eine Rückfrage zurück.'
		},
		{
			en: 'A rule can match an MCP tool’s parameter: `mcp__tickets__cancel(booking:GRP-*)` in the team’s `deny` list.',
			de: 'Eine Regel kann auf einen Parameter eines MCP-Tools passen: `mcp__tickets__cancel(booking:GRP-*)` in der `deny`-Liste des Teams.'
		}
	],
	solution: { 'settings:local': solutionLocal, 'settings:project': solutionProject },
	success: {
		en: 'Both servers connect, and the tickets rules sit in the team’s file, so they hold for everyone. Your approval stays yours: a teammate who clones the repo is still asked about `tickets` at the first start, because a server listed in `.mcp.json` doesn’t approve itself.',
		de: 'Beide Server verbinden sich, und die Tickets-Regeln stehen in der Datei des Teams, gelten also für alle. Deine Freigabe bleibt deine: Wer das Repo klont, wird beim ersten Start trotzdem nach `tickets` gefragt, denn ein Server in `.mcp.json` gibt sich nicht selbst frei.'
	}
};

export default [ticketsDesk];
