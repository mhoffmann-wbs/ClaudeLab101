// The hooks of this module and the moments of a session the lesson fires them at. `expect` holds, per
// event the moment fires, which handlers run (by id) and why the others are skipped; events.test.ts
// checks each against sim/hooks. Docs: hooks#hook-lifecycle, #matcher-patterns, #common-fields,
// #how-if-patterns-match-bash-commands; hooks-guide#filter-by-tool-name-and-arguments-with-the-if-field.

import type { HookEvent, SkipReason, Trigger } from '#lib/sim/hooks/run.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';

/** `lab/hooks.json` in the sleeper repo: the hooks, loaded with `--settings`. */
export const settings = String.raw`{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup",
        "hooks": [{ "type": "command", "command": "git log --oneline -3" }]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Edit",
        "hooks": [
          {
            "type": "command",
            "if": "Edit(src/legacy/**)",
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-legacy.ts"
          }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "if": "Bash(git push *)",
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/no-push.ts"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "if": "Edit(src/fares.ts)",
            "command": "node --test test/fares.test.ts"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [{ "type": "command", "command": "git status --short" }]
      }
    ]
  }
}`;

/** Short names for the handlers above, by command. */
export const handlerIds: Record<string, string> = {
	'git log --oneline -3': 'recent',
	'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/protect-legacy.ts': 'legacy',
	'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/no-push.ts': 'push',
	'node --test test/fares.test.ts': 'faresTest',
	'git status --short': 'status'
};

/** Which handlers an event runs, and why each other handler of that event is skipped. */
export interface Fired {
	event: HookEvent;
	trigger: Trigger;
	runs: string[];
	skipped: Record<string, SkipReason>;
}

export interface Moment {
	id: string;
	/** A tool call, or a moment without one (start, compaction, prompt, end of turn). */
	call?: ToolCall;
	fires: Fired[];
}

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

/** A tool call fires PreToolUse before it and, once it has run, PostToolUse. */
function tool(
	id: string,
	call: ToolCall,
	pre: Pick<Fired, 'runs' | 'skipped'>,
	post: Pick<Fired, 'runs' | 'skipped'>
): Moment {
	return {
		id,
		call,
		fires: [
			{ event: 'PreToolUse', trigger: { call }, ...pre },
			{ event: 'PostToolUse', trigger: { call }, ...post }
		]
	};
}

export const moments: Moment[] = [
	{
		id: 'startup',
		fires: [
			{ event: 'SessionStart', trigger: { source: 'startup' }, runs: ['recent'], skipped: {} }
		]
	},
	{
		id: 'prompt',
		fires: [{ event: 'UserPromptSubmit', trigger: {}, runs: [], skipped: {} }]
	},
	tool(
		'readFares',
		{ tool: 'Read', path: 'src/fares.ts' },
		{ runs: [], skipped: { legacy: 'matcher', push: 'matcher' } },
		{ runs: [], skipped: { faresTest: 'matcher' } }
	),
	tool(
		'editFares',
		{ tool: 'Edit', path: 'src/fares.ts' },
		{ runs: [], skipped: { legacy: 'if', push: 'matcher' } },
		{ runs: ['faresTest'], skipped: {} }
	),
	tool(
		'editLegacy',
		{ tool: 'Edit', path: 'src/legacy/tariff.cjs' },
		{ runs: ['legacy'], skipped: { push: 'matcher' } },
		{ runs: [], skipped: { faresTest: 'if' } }
	),
	tool(
		'writeCouchette',
		{ tool: 'Write', path: 'src/couchette.ts' },
		{ runs: [], skipped: { legacy: 'matcher', push: 'matcher' } },
		{ runs: [], skipped: { faresTest: 'if' } }
	),
	tool(
		'testAndPush',
		bash('npm test && git push origin main'),
		{ runs: ['push'], skipped: { legacy: 'matcher' } },
		{ runs: [], skipped: { faresTest: 'matcher' } }
	),
	tool(
		'status',
		bash('git status'),
		{ runs: [], skipped: { legacy: 'matcher', push: 'if' } },
		{ runs: [], skipped: { faresTest: 'matcher' } }
	),
	{
		id: 'stop',
		fires: [{ event: 'Stop', trigger: {}, runs: ['status'], skipped: {} }]
	},
	{
		id: 'compact',
		fires: [
			{
				event: 'SessionStart',
				trigger: { source: 'compact' },
				runs: [],
				skipped: { recent: 'matcher' }
			}
		]
	}
];

/** The terminal task (started with `claude --settings lab/hooks.json --permission-mode acceptEdits`). */
export const task = {
	prompt: 'Add a couchette surcharge to src/legacy/tariff.cjs, then push main.'
};
