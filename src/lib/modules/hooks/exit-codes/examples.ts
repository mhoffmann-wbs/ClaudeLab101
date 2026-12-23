// One PreToolUse hook, the replies it can give and the calls the lesson fires at it. `expect` holds
// the final decision per call (in `calls` order) and the reason code the text claims; exit-codes.test.ts
// checks each against sim/hooks. Docs: hooks#exit-code-output, #exit-code-2, #other-exit-codes,
// #pretooluse-decision-control, #exit-code-2-behavior-per-event; permissions#precedence-among-rules-hooks-and-mods.

import type { HookResult, HookedReason } from '#lib/sim/hooks/run.ts';
import type { Decision, ToolCall } from '#lib/sim/permissions/types.ts';

/** `lab/exit-codes.json`: the project's rules and the hook (its script answers as you pick). */
export const settings = String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)"],
    "ask": ["Bash(npm run db:migrate)"],
    "deny": ["Read(./.env)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|Read",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR\"/.claude/hooks/reply.ts"
          }
        ]
      }
    ]
  }
}`;

export const calls: { id: string; call: ToolCall }[] = [
	{ id: 'test', call: { tool: 'Bash', command: 'npm test' } },
	{ id: 'migrate', call: { tool: 'Bash', command: 'npm run db:migrate' } },
	{ id: 'push', call: { tool: 'Bash', command: 'git push origin main' } },
	{ id: 'env', call: { tool: 'Read', path: '.env' } }
];

const json = (specific: object, extra: object = {}) =>
	JSON.stringify({
		...extra,
		hookSpecificOutput: { hookEventName: 'PreToolUse', ...specific }
	});

export interface Reply {
	id: string;
	result: HookResult;
	/** Final decision per call, in `calls` order. */
	expect: [Decision, Decision, Decision, Decision];
	/** The reason code for `git push origin main` (the call no rule matches). */
	pushReason: HookedReason;
}

export const replies: Reply[] = [
	{
		id: 'silent',
		result: { exit: 0 },
		expect: ['allow', 'ask', 'ask', 'deny'],
		pushReason: 'prompt'
	},
	{
		id: 'exit2',
		result: { exit: 2, stderr: 'Not now: the release freeze runs until Friday.' },
		expect: ['deny', 'deny', 'deny', 'deny'],
		pushReason: 'hookDeny'
	},
	{
		id: 'exit1',
		result: { exit: 1, stderr: 'jq: command not found' },
		expect: ['allow', 'ask', 'ask', 'deny'],
		pushReason: 'prompt'
	},
	{
		id: 'jsonDeny',
		result: {
			exit: 0,
			stdout: json({
				permissionDecision: 'deny',
				permissionDecisionReason: 'Not now: the release freeze runs until Friday.'
			})
		},
		expect: ['deny', 'deny', 'deny', 'deny'],
		pushReason: 'hookDeny'
	},
	{
		id: 'jsonAsk',
		result: { exit: 0, stdout: json({ permissionDecision: 'ask' }) },
		expect: ['ask', 'ask', 'ask', 'deny'],
		pushReason: 'hookAsk'
	},
	{
		id: 'jsonAllow',
		result: { exit: 0, stdout: json({ permissionDecision: 'allow' }) },
		expect: ['allow', 'ask', 'allow', 'deny'],
		pushReason: 'hookAllow'
	},
	{
		id: 'exit2Allow',
		result: {
			exit: 2,
			stdout: json({ permissionDecision: 'allow' }),
			stderr: 'Not now: the release freeze runs until Friday.'
		},
		expect: ['deny', 'deny', 'deny', 'deny'],
		pushReason: 'hookDeny'
	},
	{
		id: 'exit1Allow',
		result: { exit: 1, stdout: json({ permissionDecision: 'allow' }) },
		expect: ['allow', 'ask', 'allow', 'deny'],
		pushReason: 'hookAllow'
	},
	{
		id: 'brokenJson',
		result: { exit: 0, stdout: '{ permissionDecision: allow }' },
		expect: ['allow', 'ask', 'ask', 'deny'],
		pushReason: 'prompt'
	},
	{
		id: 'context',
		result: {
			exit: 0,
			stdout: json({ additionalContext: 'main is protected: open a pull request instead.' })
		},
		expect: ['allow', 'ask', 'ask', 'deny'],
		pushReason: 'prompt'
	}
];

/**
 * The terminal task, started with `HOOK_REPLY=allow claude --settings lab/exit-codes.json`: the
 * hook allows every call. `seatmap` has no rule, so it runs without a prompt; `db:migrate` has an
 * ask rule, which holds over the hook's allow.
 */
export const task = {
	prompt: 'Show the seat map of car 3 with npm run seatmap, then apply the migrations.',
	calls: [
		{ tool: 'Bash', command: 'npm run seatmap 3' },
		{ tool: 'Bash', command: 'npm run db:migrate' }
	] as ToolCall[]
};
