// The path a call takes through the permission check, as the "why" panel shows it: the steps in the
// order sim/hooks' decideWithHooks and sim/permissions' decide check them, and which one decided.
// Pure; the panel words each step from i18n (`lab.step.*`).
//
// Order (decide.ts header, decideWithHooks): a PreToolUse hook that blocks stops the call first; then
// deny rules; ask rules; what no mode auto-approves (critical-path removals, AskUserQuestion, MCP tools that require user interaction, file
// tools outside the working directories with a block-outside key); protected paths; then a hook's
// ask or allow; the mode before any allow rule (bypassPermissions approves, plan holds edits); allow
// rules, the read-only set and acceptEdits; and last the mode's fallback (ask, or refuse in dontAsk).

import type { HookedReason } from '#lib/sim/hooks/run.ts';

export const steps = [
	'hookBlock',
	'deny',
	'ask',
	'never',
	'protected',
	'hookAnswer',
	'modeFirst',
	'allow',
	'fallback'
] as const;
export type StepId = (typeof steps)[number];

const STEP_OF: Record<HookedReason, StepId> = {
	hookDeny: 'hookBlock',
	denyRule: 'deny',
	readDenyBlocksEdit: 'deny',
	redirectDenied: 'deny',
	askRule: 'ask',
	askRuleDontAsk: 'ask',
	criticalPath: 'never',
	criticalPathDontAsk: 'never',
	userInteraction: 'never',
	userInteractionDontAsk: 'never',
	mcpInteraction: 'never',
	mcpInteractionDontAsk: 'never',
	outsideBlocked: 'never',
	protectedPath: 'protected',
	protectedPathDontAsk: 'protected',
	protectedPathBypass: 'protected',
	hookAsk: 'hookAnswer',
	hookAllow: 'hookAnswer',
	bypass: 'modeFirst',
	planEdit: 'modeFirst',
	allowRule: 'allow',
	readOnly: 'allow',
	acceptEdits: 'allow',
	noApproval: 'allow',
	prompt: 'fallback',
	dontAsk: 'fallback',
	redirectTarget: 'fallback'
};

export const stepOf = (reason: HookedReason): StepId => STEP_OF[reason];

export type StepState = 'passed' | 'decided' | 'notReached';

/** Every step with its state: checked without a match, the one that decided, or never reached. */
export function whySteps(reason: HookedReason): { id: StepId; state: StepState }[] {
	const at = steps.indexOf(stepOf(reason));
	return steps.map((id, i) => ({
		id,
		state: i < at ? 'passed' : i === at ? 'decided' : 'notReached'
	}));
}
