import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Run Claude Code without a prompt', de: 'Claude Code ohne Rückfragen ausführen' },
	summary: {
		en: 'claude -p in a script: which calls run when nobody can answer a prompt, what --allowedTools and the modes change, and what --bare and the output formats give you.',
		de: 'claude -p in einem Skript: welche Aufrufe laufen, wenn niemand eine Rückfrage beantworten kann, was --allowedTools und die Modi ändern und was --bare und die Ausgabeformate liefern.'
	},
	docs: [
		{ page: 'headless', anchor: 'auto-approve-tools' },
		{ page: 'headless', anchor: 'get-structured-output' },
		{ page: 'headless', anchor: 'start-faster-with-bare-mode' },
		{ page: 'permission-modes', anchor: 'which-mode-a-non-interactive-run-starts-in' },
		{ page: 'permission-modes', anchor: 'allow-only-pre-approved-tools-with-dontask-mode' },
		{ page: 'permissions', anchor: 'read-and-edit' },
		{ page: 'cli-reference', anchor: 'cli-flags' }
	],
	related: ['permissions/modes', 'permissions/allow-deny', 'mcp/servers']
} satisfies ModuleMetaInput;
