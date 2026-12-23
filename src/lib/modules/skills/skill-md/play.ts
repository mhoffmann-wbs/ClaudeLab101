// Everything the lesson shows for one setup, through sim/skills (and sim/permissions for the
// injected command, sim/context for token estimates).

import { estimateTokens } from '#lib/sim/context/budget.ts';
import type { Env } from '#lib/sim/permissions/types.ts';
import { injectedCheck } from '#lib/sim/skills/check.ts';
import { listingEntry, menuEntry, parseSkill } from '#lib/sim/skills/define.ts';
import { render, whoInvokes, type ShellResult } from '#lib/sim/skills/invoke.ts';
import { reattach } from '#lib/sim/skills/lifecycle.ts';
import {
	LATER_SKILL_TOKENS,
	messages,
	ROUTES_COMMAND,
	ROUTES_OUTPUT,
	SKILL_DIR,
	type MessageId
} from './examples.ts';

export const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

/** The starter's one command runs for real; any other is a stand-in (`known: false`). */
export function runCommand(command: string): ShellResult & { known: boolean } {
	if (command === ROUTES_COMMAND) return { exitCode: 0, output: ROUTES_OUTPUT, known: true };
	return { exitCode: 0, output: `[output of ${command}]`, known: false };
}

export interface Setup {
	file: string;
	message: MessageId;
	/** Skills invoked after this one, before a compaction. */
	later: number;
}

export function play(s: Setup) {
	const def = parseSkill(s.file, SKILL_DIR);
	const listing = listingEntry(def);
	const menu = menuEntry(def);
	const msg = messages.find((m) => m.id === s.message)!;
	const who = whoInvokes(def, msg.text);
	const args = who.invoker === 'you' ? who.args : msg.claudeArgs;
	const rendered = who.refused
		? undefined
		: render(def, { args, check: injectedCheck(def, [], 'default', env), run: runCommand });
	const bodyTokens = rendered?.ok ? estimateTokens(rendered.text) : 0;
	const after = rendered?.ok
		? reattach([
				{ skill: def.name, tokens: bodyTokens },
				...Array.from({ length: s.later }, (_, i) => ({
					skill: `skill-${i + 1}`,
					tokens: LATER_SKILL_TOKENS
				}))
			])
		: [];
	return {
		def,
		listing,
		listingTokens: estimateTokens(listing.text),
		menu,
		who,
		args,
		rendered,
		bodyTokens,
		after,
		/** The stand-in output was used for a command the starter doesn't have. */
		standIn: rendered?.ok ? rendered.injections.some((i) => i.command !== ROUTES_COMMAND) : false
	};
}
