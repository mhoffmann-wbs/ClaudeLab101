// The session of this module: Claude adds couchette fares, which breaks the fares test that expects
// couchettes to have no fare. Two hooks run `.claude/hooks/run-tests.ts`: PostToolUse after an edit,
// Stop before Claude ends its turn. The script fixes what Claude tries, including what it does when
// a hook pushes back (`ifFeedback`, `ifStopBlocked`); after-edits.test.ts plays it through
// sim/session for each variant and pins what the text claims.
// Docs: hooks-guide#auto-format-code-after-edits, hooks#posttooluse-decision-control,
// hooks#stop-decision-control, hooks#exit-code-2-behavior-per-event.

import type { Localized } from '#lib/i18n/langs.ts';
import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { HookResult } from '#lib/sim/hooks/run.ts';
import type { ClaudeStep, Script } from '#lib/sim/session/run.ts';
import { starterFiles } from '#lib/starter/files.ts';

export const RUN_TESTS = 'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/run-tests.ts';

/** `lab/after-edits.json`: both hooks. The lesson leaves either group out. */
export const settings = String.raw`{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/run-tests.ts"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/run-tests.ts"
          }
        ]
      }
    ]
  }
}`;

/** The settings with only the hooks of the events given. */
export function settingsWith(events: ('PostToolUse' | 'Stop')[]): string {
	const json = JSON.parse(settings) as { hooks: Record<string, unknown> };
	for (const e of Object.keys(json.hooks)) if (!events.includes(e as 'Stop')) delete json.hooks[e];
	return JSON.stringify(json, null, 2);
}

const failure =
	'Tests failed (test/fares.test.ts):\n✖ couchettes have no fare yet\n  AssertionError [ERR_ASSERTION]: Missing expected exception.';

/**
 * What run-tests.ts reports, run after run: the first run fails (the test still expects couchettes
 * to have no fare); once Claude has fixed the test, every later run passes.
 */
export const runResults: HookResult[] = [{ exit: 2, stderr: failure }, { exit: 0 }];

export const prompt: Localized = {
	en: 'Add couchette fares at 14 cents per km.',
	de: 'Füg Liegewagen-Tarife mit 14 Cent pro km hinzu.'
};

export const says: Record<string, Localized> = {
	done: {
		en: 'Couchette fares are in: 14 cents per km.',
		de: 'Liegewagen-Tarife sind drin: 14 Cent pro km.'
	},
	fixedAfterStop: {
		en: 'The Stop hook found a failing test: it still expected couchettes to have no fare. I updated it; the tests pass now.',
		de: 'Der Stop-Hook hat einen fehlschlagenden Test gefunden: Er hat noch erwartet, dass Liegewagen keinen Tarif haben. Ich habe ihn angepasst; jetzt laufen die Tests durch.'
	}
};

const size = (path: string) => estimateTokens(starterFiles[path]);
const say = (id: string): ClaudeStep => ({ kind: 'say', id, tokens: estimateTokens(says[id].en) });
const fixTest = (suffix: string): ClaudeStep[] => [
	{
		kind: 'tool',
		id: `readTest${suffix}`,
		call: { tool: 'Read', path: 'test/fares.test.ts' },
		result: { tokens: size('test/fares.test.ts') }
	},
	{
		kind: 'tool',
		id: `editTest${suffix}`,
		call: { tool: 'Edit', path: 'test/fares.test.ts' },
		result: { tokens: 300 }
	}
];

export const script: Script = {
	startup: [{ label: 'system', part: 'system', tokens: 4_200 }],
	summaryTokens: 2_000,
	turns: [
		{
			id: 'couchette',
			tokens: estimateTokens(prompt.en),
			steps: [
				{
					kind: 'tool',
					id: 'readFares',
					call: { tool: 'Read', path: 'src/fares.ts' },
					result: { tokens: size('src/fares.ts') }
				},
				{
					kind: 'tool',
					id: 'editFares',
					call: { tool: 'Edit', path: 'src/fares.ts' },
					result: { tokens: 300 },
					ifFeedback: fixTest('')
				},
				say('done')
			],
			ifStopBlocked: [...fixTest('2'), say('fixedAfterStop')]
		}
	]
};

export const variants = [
	{ id: 'none', events: [] },
	{ id: 'post', events: ['PostToolUse'] },
	{ id: 'stop', events: ['Stop'] },
	{ id: 'both', events: ['PostToolUse', 'Stop'] }
] as const;

/** The terminal task. */
export const task = {
	prompt: prompt.en
};
