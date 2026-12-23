// claude/models: how you start Claude Code in the sleeper repo (account, the `model` setting,
// `--model`, `/model`, `--effort`, CLAUDE_CODE_DISABLE_1M_CONTEXT) and the docs' guidance on which
// model and effort fit which job, with a sleeper job for each. models.test.ts pins what the text
// claims through sim/models.
// Docs: model-config#model-aliases, #setting-your-model, #default-model-setting, #extended-context,
// #adjust-effort-level, #choose-an-effort-level.

import type { Account, Effort } from '#lib/sim/models/models.ts';

export const accounts: Account[] = ['subscription', 'enterprise', 'ciToken'];

export interface Setup {
	account: Account;
	/** `model` in .claude/settings.json */
	setting: string;
	/** `claude --model …` */
	flag: string;
	/** `/model …` during the session */
	slash: string;
	/** `--effort …`, '' for none */
	effort: Effort | '';
	disable1M: boolean;
}

export const start: Setup = {
	account: 'subscription',
	setting: '',
	flag: '',
	slash: '',
	effort: '',
	disable1M: false
};

/** #model-aliases: each alias, the docs' words for it, and a job in the sleeper repo. */
export const whenToUse = [
	{
		alias: 'opus',
		en: 'the recommended starting point for most coding and other complex, multi-step work',
		de: 'der empfohlene Ausgangspunkt für die meiste Programmierarbeit und andere komplexe, mehrstufige Aufgaben',
		jobEn: 'add a couchette fare to src/fares.ts, with tests',
		jobDe: 'einen Couchette-Tarif in src/fares.ts ergänzen, mit Tests'
	},
	{
		alias: 'sonnet',
		en: 'lighter, well-scoped tasks',
		de: 'leichtere, klar umrissene Aufgaben',
		jobEn: 'add a new route to src/routes.ts',
		jobDe: 'eine neue Route in src/routes.ts eintragen'
	},
	{
		alias: 'haiku',
		en: 'simple tasks, fast and efficient',
		de: 'einfache Aufgaben, schnell und sparsam',
		jobEn: 'list the routes that leave after 21:00',
		jobDe: 'die Routen auflisten, die nach 21:00 abfahren'
	},
	{
		alias: 'fable',
		en: 'your hardest and longest-running tasks',
		de: 'deine schwierigsten und am längsten laufenden Aufgaben',
		jobEn: 'port the legacy tariff in src/legacy/ to TypeScript, with a goal',
		jobDe: 'den alten Tarif in src/legacy/ nach TypeScript portieren, mit einem Ziel'
	}
] as const;

/** The TryThis setups. */
export const tries = {
	flagOverSetting: { ...start, setting: 'haiku', flag: 'sonnet' },
	opus46: { ...start, flag: 'claude-opus-4-6', effort: 'xhigh' as const },
	opusplan: { ...start, flag: 'opusplan' },
	enterprise: { ...start, account: 'enterprise' as const }
};

export const terminal = {
	start: 'claude --model sonnet --permission-mode default',
	line: '/status'
};
