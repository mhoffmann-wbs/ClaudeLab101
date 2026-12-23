// What happens to an invoked skill's content later in the session.
//
// Docs (see CC_VERSION in sim/version.ts):
// - skills#skill-content-lifecycle: the rendered content enters the conversation as one message and
//   stays across turns; the file isn't re-read. Re-invoking with identical content adds a short note
//   instead of a second copy; different content (other arguments, new `!` output) is appended again.
//   After compaction Claude Code re-attaches the most recent invocation of each skill, keeping its
//   first 5,000 tokens, within a combined 25,000 tokens filled from the most recently invoked skill.
// - context-window#what-survives-compaction: oldest dropped first once the total budget is exceeded.
//
// Assumed: once a skill no longer fits the remaining budget, it and every older one are dropped (the
// docs say oldest first, not whether a smaller older skill still fills the gap). Token counts are
// inputs.

export const PER_SKILL_TOKENS = 5_000;
export const TOTAL_TOKENS = 25_000;

export interface Invocation {
	skill: string;
	/** The rendered content. */
	text: string;
	tokens: number;
}

/** What an invocation adds to the conversation, given the ones before it. */
export function addInvocation(
	before: readonly Invocation[],
	next: Invocation
): { adds: 'content' | 'alreadyLoaded'; tokens: number } {
	const last = [...before].reverse().find((i) => i.skill === next.skill);
	if (last && last.text === next.text) return { adds: 'alreadyLoaded', tokens: 0 };
	return { adds: 'content', tokens: next.tokens };
}

export interface Reattached {
	skill: string;
	/** Tokens of its most recent invocation. */
	tokens: number;
	/** Tokens that come back after compaction. */
	kept: number;
	status: 'full' | 'truncated' | 'dropped';
}

/**
 * The skills that come back after a compaction, newest first. `invocations` in the order they
 * happened; an earlier invocation of the same skill is replaced by its latest.
 */
export function reattach(invocations: readonly { skill: string; tokens: number }[]): Reattached[] {
	const latest: { skill: string; tokens: number }[] = [];
	for (const inv of [...invocations].reverse())
		if (!latest.some((l) => l.skill === inv.skill)) latest.push(inv);
	let left = TOTAL_TOKENS;
	let full = false;
	return latest.map(({ skill, tokens }) => {
		const capped = Math.min(tokens, PER_SKILL_TOKENS);
		if (full || capped > left) {
			full = true;
			return { skill, tokens, kept: 0, status: 'dropped' };
		}
		left -= capped;
		return { skill, tokens, kept: capped, status: capped < tokens ? 'truncated' : 'full' };
	});
}
