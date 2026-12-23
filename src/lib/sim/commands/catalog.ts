// The commands the simulator knows: the built-in commands and bundled skills the modules have used so
// far, plus the few the docs' own examples need (`/add-dir`, `/heapdump`, `/security-review`, …).
// Names, aliases, argument hints and kinds are copied from the docs' table.
// Docs: commands#all-commands, commands#commands-across-a-typical-workflow, skills#bundled-skills.
//
// Left out: the ~80 other commands of the real menu (so the simulated menu lists fewer matches than
// yours), availability by plan, platform or version, MCP prompts, your own skills (skills/skill-md).

/**
 * `builtin`: fixed logic coded into the CLI. `skill`: a bundled skill, a prompt handed to Claude
 * (commands#all-commands: marked **Skill**; skills#bundled-skills).
 */
export type CommandKind = 'builtin' | 'skill';

/** The docs' "Commands across a typical workflow" sections; `other` = not named there. */
export type Stage =
	'firstSession' | 'duringTask' | 'parallel' | 'ship' | 'between' | 'wrong' | 'other';

export interface Command {
	name: string;
	aliases: string[];
	/** The argument hint as the docs' table writes it (`<arg>` required, `[arg]` optional). */
	args: string;
	kind: CommandKind;
	stage: Stage;
	/** Kept out of the menu until you type the full name (commands#how-the-command-menu-…). */
	hidden?: boolean;
	/** Runs at once while Claude is responding instead of waiting for the turn to end. */
	immediate?: boolean;
	/** The module ('chapter/slug') where the app first uses it. */
	met?: string;
}

export const commands: Command[] = [
	// First session in a repo
	{
		name: 'init',
		aliases: [],
		args: '',
		kind: 'builtin',
		stage: 'firstSession',
		met: 'memory/claude-md'
	},
	{
		name: 'memory',
		aliases: [],
		args: '',
		kind: 'builtin',
		stage: 'firstSession',
		met: 'memory/claude-md'
	},
	{
		name: 'permissions',
		aliases: ['allowed-tools'],
		args: '',
		kind: 'builtin',
		stage: 'firstSession',
		met: 'first-session/start'
	},
	// During a task
	{
		name: 'plan',
		aliases: [],
		args: '[open|description]',
		kind: 'builtin',
		stage: 'duringTask',
		met: 'workflows/plan-mode'
	},
	{ name: 'model', aliases: [], args: '[model]', kind: 'builtin', stage: 'duringTask' },
	{
		name: 'context',
		aliases: [],
		args: '[all]',
		kind: 'builtin',
		stage: 'duringTask',
		met: 'memory/claude-md'
	},
	{
		name: 'compact',
		aliases: [],
		args: '[instructions]',
		kind: 'builtin',
		stage: 'duringTask',
		met: 'first-session/resume'
	},
	{ name: 'btw', aliases: [], args: '[question]', kind: 'builtin', stage: 'duringTask' },
	// Run work in parallel
	{
		name: 'tasks',
		aliases: ['bashes'],
		args: '',
		kind: 'builtin',
		stage: 'parallel',
		immediate: true
	},
	// Before you ship
	{ name: 'diff', aliases: [], args: '', kind: 'builtin', stage: 'ship', met: 'workflows/review' },
	{
		name: 'code-review',
		aliases: ['review'],
		args: '[low|medium|high|xhigh|max|ultra] [--fix] [pr#|branch|path]',
		kind: 'skill',
		stage: 'ship',
		met: 'workflows/review'
	},
	{ name: 'security-review', aliases: [], args: '', kind: 'builtin', stage: 'ship' },
	// Between sessions
	{
		name: 'clear',
		aliases: ['reset', 'new'],
		args: '[name]',
		kind: 'builtin',
		stage: 'between',
		met: 'first-session/resume'
	},
	{
		name: 'resume',
		aliases: ['continue'],
		args: '[session]',
		kind: 'builtin',
		stage: 'between',
		met: 'first-session/resume'
	},
	// When something is wrong
	{
		name: 'rewind',
		aliases: ['checkpoint', 'undo'],
		args: '',
		kind: 'builtin',
		stage: 'wrong',
		met: 'first-session/resume'
	},
	{
		name: 'doctor',
		aliases: ['checkup'],
		args: '[prompt-audit [path]]',
		kind: 'skill',
		stage: 'wrong'
	},
	// Not named in the workflow sections
	{
		name: 'autocompact',
		aliases: [],
		args: '[auto|<tokens>]',
		kind: 'builtin',
		stage: 'other',
		met: 'memory/context'
	},
	{
		name: 'status',
		aliases: [],
		args: '',
		kind: 'builtin',
		stage: 'other',
		immediate: true,
		met: 'permissions/settings-files'
	},
	{ name: 'hooks', aliases: [], args: '', kind: 'builtin', stage: 'other', met: 'hooks/events' },
	{
		name: 'exit',
		aliases: ['quit'],
		args: '',
		kind: 'builtin',
		stage: 'other',
		met: 'first-session/resume'
	},
	{ name: 'add-dir', aliases: [], args: '<path>', kind: 'builtin', stage: 'other' },
	{ name: 'help', aliases: [], args: '', kind: 'builtin', stage: 'other' },
	{
		name: 'usage',
		aliases: ['cost', 'stats'],
		args: '',
		kind: 'builtin',
		stage: 'other',
		immediate: true
	},
	{ name: 'heapdump', aliases: [], args: '', kind: 'builtin', stage: 'other', hidden: true }
];

export function findCommand(name: string): Command | undefined {
	return commands.find((c) => c.name === name || c.aliases.includes(name));
}
