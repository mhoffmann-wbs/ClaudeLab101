import type { Localized } from '#lib/i18n/langs.ts';

export interface Chapter {
	id: string;
	number: number;
	title: Localized;
	summary: Localized;
}

/** Chapter order here is the order in navigation and on the start page. Numbered from 0. */
export const chapters: Chapter[] = [
	{
		id: 'claude',
		number: 0,
		title: { en: 'How Claude works', de: 'Wie Claude arbeitet' },
		summary: {
			en: 'Models, tokens, the context window, and the loop of thinking and tool calls.',
			de: 'Modelle, Tokens, das Kontextfenster und die Schleife aus Denken und Tool-Aufrufen.'
		}
	},
	{
		id: 'prompting',
		number: 1,
		title: { en: 'Prompting for code', de: 'Prompts für Code' },
		summary: {
			en: 'Say what you want, point at the right files, and ask for a plan before the code.',
			de: 'Sagen, was du willst, auf die richtigen Dateien zeigen und erst einen Plan verlangen.'
		}
	},
	{
		id: 'first-session',
		number: 2,
		title: { en: 'Your first session', de: 'Deine erste Sitzung' },
		summary: {
			en: 'Start Claude Code, read its tool calls, approve or stop them, and pick up where you left off.',
			de: 'Claude Code starten, seine Tool-Aufrufe lesen, freigeben oder stoppen und später weitermachen.'
		}
	},
	{
		id: 'permissions',
		number: 3,
		title: { en: 'Permissions & settings', de: 'Berechtigungen & Einstellungen' },
		summary: {
			en: 'Allow, ask and deny rules, permission modes, and which settings file wins.',
			de: 'Allow-, Ask- und Deny-Regeln, Berechtigungsmodi und welche Einstellungsdatei gewinnt.'
		}
	},
	{
		id: 'memory',
		number: 4,
		title: { en: 'Memory & context', de: 'Gedächtnis & Kontext' },
		summary: {
			en: 'CLAUDE.md files, what fills the context window, and what compaction keeps.',
			de: 'CLAUDE.md-Dateien, was das Kontextfenster füllt und was beim Komprimieren bleibt.'
		}
	},
	{
		id: 'workflows',
		number: 5,
		title: { en: 'Workflows', de: 'Arbeitsabläufe' },
		summary: {
			en: 'Explore, plan, code, commit: plan mode, tests first, and reviewing what Claude changed.',
			de: 'Erkunden, planen, coden, committen: Plan-Modus, Tests zuerst und Änderungen prüfen.'
		}
	},
	{
		id: 'skills',
		number: 6,
		title: { en: 'Commands & skills', de: 'Befehle & Skills' },
		summary: {
			en: 'Built-in slash commands, your own skills, and output styles.',
			de: 'Eingebaute Slash-Befehle, eigene Skills und Ausgabestile.'
		}
	},
	{
		id: 'subagents',
		number: 7,
		title: { en: 'Subagents', de: 'Subagenten' },
		summary: {
			en: 'Hand work to helpers with their own context, tools and model.',
			de: 'Arbeit an Helfer mit eigenem Kontext, eigenen Tools und eigenem Modell abgeben.'
		}
	},
	{
		id: 'hooks',
		number: 8,
		title: { en: 'Hooks', de: 'Hooks' },
		summary: {
			en: 'Run your own scripts on Claude Code’s events, and block a tool call before it runs.',
			de: 'Eigene Skripte bei Ereignissen von Claude Code ausführen und Tool-Aufrufe vorher blockieren.'
		}
	},
	{
		id: 'mcp',
		number: 9,
		title: { en: 'MCP', de: 'MCP' },
		summary: {
			en: 'Connect tools and data through MCP servers, and control what they may do.',
			de: 'Tools und Daten über MCP-Server anbinden und festlegen, was sie dürfen.'
		}
	},
	{
		id: 'plugins',
		number: 10,
		title: { en: 'Plugins & team setup', de: 'Plugins & Team-Setup' },
		summary: {
			en: 'Bundle skills, agents and hooks as plugins, and share a setup through the repo.',
			de: 'Skills, Agenten und Hooks als Plugins bündeln und ein Setup über das Repo teilen.'
		}
	},
	{
		id: 'automation',
		number: 11,
		title: { en: 'Automation', de: 'Automatisierung' },
		summary: {
			en: 'Headless runs, the Agent SDK, GitHub Actions, and parallel sessions in worktrees.',
			de: 'Headless-Läufe, das Agent SDK, GitHub Actions und parallele Sitzungen in Worktrees.'
		}
	}
];
