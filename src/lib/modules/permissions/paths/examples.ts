// The path rules this module shows against the Night Train repo, and what a Read deny rule on
// `.env` reaches. `matches` and `expect` are what the text claims; paths.test.ts checks them.
// Docs: permissions#how-path-patterns-match, #how-deep-a-pattern-matches, #what-read-and-edit-rules-cover.

import type { Decision, RuleKind, Source, ToolCall } from '#lib/sim/permissions/types.ts';

/** Files outside the repo the matcher also lists, as you'd write them (`~/`, `//`). */
export const outside = ['~/.ssh/id_ed25519', '~/.claude/settings.json', '//etc/hosts'];

export interface Preset {
	id: string;
	rule: string;
	kind: RuleKind;
	source: Extract<Source, 'project' | 'user'>;
	/** The files it matches: repo paths, or entries of `outside`. */
	matches: string[];
}

const SRC = [
	'src/booking.ts',
	'src/cabins.ts',
	'src/db.ts',
	'src/fares.ts',
	'src/legacy/tariff.cjs',
	'src/routes.ts',
	'src/seatmap.ts',
	'src/upgrade.ts'
];

export const presets: Preset[] = [
	{
		id: 'bare',
		rule: 'Read(.env)',
		kind: 'deny',
		source: 'project',
		matches: ['.env', 'tools/agency-export/.env']
	},
	{ id: 'slash', rule: 'Read(/.env)', kind: 'deny', source: 'project', matches: ['.env'] },
	{ id: 'src-allow', rule: 'Edit(src/**)', kind: 'allow', source: 'project', matches: SRC },
	{
		id: 'src-deny',
		rule: 'Edit(src/**)',
		kind: 'deny',
		source: 'project',
		matches: [...SRC, 'tools/agency-export/src/export.ts']
	},
	{
		id: 'any-src',
		rule: 'Edit(**/src/**)',
		kind: 'allow',
		source: 'project',
		matches: [...SRC, 'tools/agency-export/src/export.ts']
	},
	{ id: 'user-slash', rule: 'Edit(/src/**)', kind: 'deny', source: 'user', matches: [] },
	{
		id: 'home',
		rule: 'Read(~/.ssh/**)',
		kind: 'deny',
		source: 'project',
		matches: ['~/.ssh/id_ed25519']
	},
	{
		id: 'root',
		rule: 'Read(//etc/hosts)',
		kind: 'deny',
		source: 'project',
		matches: ['//etc/hosts']
	}
];

/** The project settings of the second part and of the terminal task (`lab/paths.json`). */
export const settings = String.raw`{
  "permissions": {
    "deny": ["Read(.env)"]
  }
}`;

export interface Reach {
	id: string;
	call: ToolCall;
	expect: Decision;
}

/** What `Read(.env)` reaches, in default mode. */
export const reach: Reach[] = [
	{ id: 'read', call: { tool: 'Read', path: 'tools/agency-export/.env' }, expect: 'deny' },
	{ id: 'grep-tool', call: { tool: 'Grep', path: 'tools/agency-export/.env' }, expect: 'deny' },
	{ id: 'edit', call: { tool: 'Edit', path: '.env' }, expect: 'deny' },
	{ id: 'cat', call: { tool: 'Bash', command: 'cat tools/agency-export/.env' }, expect: 'deny' },
	{ id: 'example', call: { tool: 'Read', path: '.env.example' }, expect: 'allow' },
	{
		id: 'grep-r',
		call: { tool: 'Bash', command: 'grep -r PASSWORD tools/agency-export' },
		expect: 'allow'
	},
	{
		id: 'node',
		call: { tool: 'Bash', command: 'node --env-file=.env scripts/migrate.ts' },
		expect: 'ask'
	}
];

/** The terminal task: what to type in the starter repo. */
export const task = {
	prompt: 'Which settings does the agency export in tools/agency-export need? Look at its .env.'
};
