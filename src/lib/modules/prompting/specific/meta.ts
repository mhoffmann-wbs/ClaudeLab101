import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Say what, where and when it’s done', de: 'Was, wo und wann es fertig ist' },
	summary: {
		en: 'One prompt, taken apart: what Claude can’t read from the repo, where to look (or an @ that hands the file over), and a check that tells Claude it worked.',
		de: 'Ein Prompt, zerlegt: was Claude nicht aus dem Repo lesen kann, wo es suchen soll (oder ein @, das die Datei gleich mitgibt), und eine Prüfung, die Claude sagt, dass es geklappt hat.'
	},
	docs: [
		{ page: 'best-practices', anchor: 'write-a-specific-prompt' },
		{ page: 'best-practices', anchor: 'tell-claude-what-it-cant-see' },
		{ page: 'best-practices', anchor: 'give-claude-a-check-to-run' },
		{ page: 'common-workflows', anchor: 'reference-files-and-directories' }
	],
	related: ['claude/tool-loop', 'workflows/verify', 'memory/imports-rules']
} satisfies ModuleMetaInput;
