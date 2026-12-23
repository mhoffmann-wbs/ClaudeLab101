// The permission mode a subagent runs in (sub-agents#permission-modes).
//
// - Unset: the main conversation's mode.
// - Main in bypassPermissions, acceptEdits or auto: the subagent runs in that mode; its own
//   `permissionMode` is ignored.
// - Main in plan: the subagent stays in plan mode, whatever it sets (teammates left out).
// - Main in default or dontAsk: the subagent's `permissionMode` applies, except `bypassPermissions`
//   (keeps the main mode) and `auto` when auto mode isn't available (keeps the main mode).
// `manual` is an alias for `default`. Auto mode is not modelled elsewhere in the simulators, so
// `autoAvailable` defaults to false.

import type { Mode } from '../permissions/types.ts';

export type AgentMode = Mode | 'auto';

export type ModeFrom =
	| 'inherited' // no permissionMode: the main mode
	| 'mainWins' // main is bypassPermissions, acceptEdits or auto
	| 'planStays' // main is plan
	| 'own' // the subagent's permissionMode applies
	| 'bypassRefused' // set bypassPermissions under default/dontAsk: keeps the main mode
	| 'autoUnavailable' // set auto, not available: keeps the main mode
	| 'invalid'; // not a mode: keeps the main mode (assumed)

const VALID = ['default', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions', 'plan'];

export function subagentMode(
	main: AgentMode,
	set: string | undefined,
	autoAvailable = false
): { mode: AgentMode; from: ModeFrom } {
	const own = set === 'manual' ? 'default' : set;
	if (own === undefined) return { mode: main, from: 'inherited' };
	if (main === 'bypassPermissions' || main === 'acceptEdits' || main === 'auto')
		return { mode: main, from: 'mainWins' };
	if (main === 'plan') return { mode: 'plan', from: 'planStays' };
	if (!VALID.includes(own)) return { mode: main, from: 'invalid' };
	if (own === 'bypassPermissions') return { mode: main, from: 'bypassRefused' };
	if (own === 'auto' && !autoAvailable) return { mode: main, from: 'autoUnavailable' };
	return { mode: own as AgentMode, from: 'own' };
}
