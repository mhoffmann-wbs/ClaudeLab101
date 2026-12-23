// The model a subagent runs on (sub-agents#choose-a-model, #which-version-a-model-alias-selects).
//
// First of: the per-invocation `model` parameter (an alias), the definition's `model` (`inherit`
// means the parent's), CLAUDE_CODE_SUBAGENT_MODEL, the parent's model. The environment variable
// alone doesn't change the built-in Explore and Plan. A family alias runs on the parent's version
// when the parent is of the same family.
//
// The aliases are sim/models' (Anthropic API, no allowlist). Left out: Explore on Opus when the
// parent runs Fable, mods, allowlists, providers.

import { ALIASES } from '#lib/sim/models/models.ts';

export { ALIASES };

export type ModelFrom = 'parameter' | 'definition' | 'env' | 'parent';

const family = (id: string) => /claude-(opus|sonnet|haiku|fable)/.exec(id)?.[1];

function resolve(value: string, parent: string): string {
	if (value === 'inherit') return parent;
	if (value in ALIASES)
		return family(parent) === value ? parent : ALIASES[value as keyof typeof ALIASES];
	return value;
}

export function subagentModel(input: {
	parent: string;
	parameter?: string;
	definition?: string;
	env?: string;
	/** Explore and Plan ignore the environment variable on its own. */
	builtinExplorePlan?: boolean;
}): { model: string; from: ModelFrom } {
	if (input.parameter) return { model: resolve(input.parameter, input.parent), from: 'parameter' };
	if (input.definition)
		return { model: resolve(input.definition, input.parent), from: 'definition' };
	if (input.env && !input.builtinExplorePlan)
		return { model: resolve(input.env, input.parent), from: 'env' };
	return { model: input.parent, from: 'parent' };
}
