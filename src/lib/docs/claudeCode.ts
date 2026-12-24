// Links to the official Claude Code documentation. Every module links the docs pages it teaches
// (CLAUDE.md); build the URLs here, never by hand. Page names are typed, so a link to an unknown page
// is a type error. `scripts/check_doc_links.mjs` checks that every page exists in English and German
// (needs the network). The page list comes from https://code.claude.com/docs/llms.txt.

import type { Lang, Localized } from '#lib/i18n/langs.ts';

export const CC_DOCS = 'https://code.claude.com/docs/';

/**
 * Docs pages by their path after `/docs/<lang>/`, with each language's page title as the docs show it
 * (the German docs say "Sie"; quote their titles as they are).
 * Add a page when a module teaches it.
 */
export const ccPages = {
	overview: { en: 'Overview', de: 'Übersicht' },
	quickstart: { en: 'Quickstart', de: 'Schnellstart' },
	'how-claude-code-works': { en: 'How Claude Code works', de: 'So funktioniert Claude Code' },
	'best-practices': { en: 'Best practices for Claude Code', de: 'Best Practices für Claude Code' },
	'common-workflows': { en: 'Common workflows', de: 'Häufige Workflows' },
	goal: { en: 'Keep Claude working toward a goal', de: 'Claude auf ein Ziel hinarbeiten lassen' },
	'interactive-mode': { en: 'Interactive mode', de: 'Interaktiver Modus' },
	'cli-reference': { en: 'CLI reference', de: 'CLI-Referenz' },
	commands: { en: 'Commands', de: 'Befehle' },
	'tools-reference': { en: 'Tools reference', de: 'Tools-Referenz' },
	permissions: { en: 'Configure permissions', de: 'Berechtigungen konfigurieren' },
	'permission-modes': { en: 'Choose a permission mode', de: 'Wählen Sie einen Berechtigungsmodus' },
	settings: { en: 'Settings files and precedence', de: 'Einstellungsdateien und Rangfolge' },
	'settings-reference': { en: 'All settings', de: 'Alle Einstellungen' },
	sandboxing: { en: 'Bash sandboxing overview', de: 'Überblick über das Bash-Sandboxing' },
	memory: { en: 'How Claude remembers your project', de: 'Wie Claude sich Ihr Projekt merkt' },
	'claude-directory': {
		en: 'Explore the .claude directory',
		de: 'Erkunden Sie das .claude-Verzeichnis'
	},
	'context-window': { en: 'Explore the context window', de: 'Erkunden Sie das Kontextfenster' },
	checkpointing: { en: 'Checkpointing', de: 'Checkpointing' },
	'code-review-local': {
		en: 'Review locally with /code-review',
		de: 'Lokal mit /code-review prüfen'
	},
	sessions: { en: 'Manage sessions', de: 'Sitzungen verwalten' },
	'model-config': { en: 'Model configuration', de: 'Modellkonfiguration' },
	costs: { en: 'Manage costs effectively', de: 'Kosten effektiv verwalten' },
	skills: { en: 'Extend Claude with skills', de: 'Claude mit Skills erweitern' },
	'output-styles': { en: 'Output styles', de: 'Ausgabestile' },
	'prompt-caching': {
		en: 'How Claude Code uses prompt caching',
		de: 'Wie Claude Code Prompt-Caching nutzt'
	},
	'sub-agents': { en: 'Create custom subagents', de: 'Benutzerdefinierte Subagenten erstellen' },
	hooks: { en: 'Hooks reference', de: 'Hooks-Referenz' },
	'hooks-guide': { en: 'Automate actions with hooks', de: 'Automatisieren Sie Aktionen mit Hooks' },
	mcp: {
		en: 'Connect Claude Code to tools via MCP',
		de: 'Claude Code mit Tools über MCP verbinden'
	},
	plugins: { en: 'Plugins overview', de: 'Plugins-Übersicht' },
	'plugins/install': {
		en: 'Install and manage plugins',
		de: 'Plugins installieren und verwalten'
	},
	'plugins/loading': { en: 'Plugin loading reference', de: 'Plugin-Ladereferenz' },
	'plugins/components': {
		en: 'Add components to a plugin',
		de: 'Komponenten zu einem Plugin hinzufügen'
	},
	headless: {
		en: 'Run Claude Code programmatically',
		de: 'Claude Code programmgesteuert ausführen'
	},
	'agent-sdk/overview': { en: 'Agent SDK overview', de: 'Agent SDK – Übersicht' },
	'github-actions': { en: 'Claude Code GitHub Actions', de: 'Claude Code GitHub Actions' },
	worktrees: {
		en: 'Run parallel sessions with worktrees',
		de: 'Parallele Sitzungen mit Worktrees ausführen'
	},
	security: { en: 'Security', de: 'Sicherheit' }
} as const satisfies Record<string, Localized>;

export type CcPage = keyof typeof ccPages;

/** A docs link: a page, optionally with an anchor on it (`#wildcard-patterns`). */
export interface DocRef {
	page: CcPage;
	anchor?: string;
}

/**
 * The URL of a docs page. German readers get the German docs, which use the same paths and anchors.
 */
export function ccDoc(page: CcPage, lang: Lang = 'en', anchor?: string): string {
	return `${CC_DOCS}${lang}/${page}${anchor ? `#${anchor}` : ''}`;
}

export function docHref(ref: DocRef, lang: Lang = 'en'): string {
	return ccDoc(ref.page, lang, ref.anchor);
}
