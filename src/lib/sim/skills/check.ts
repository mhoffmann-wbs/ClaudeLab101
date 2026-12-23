// The permission check for a skill's injected commands, through sim/permissions: your rules plus the
// skill's `allowed-tools` as allow rules, so deny and ask rules still win
// (skills#permission-checks-on-injected-commands). `${CLAUDE_*}` variables are replaced in the
// skill's Bash rules too (skills#available-string-substitutions).

import { decide } from '#lib/sim/permissions/decide.ts';
import { rulesOf } from '#lib/sim/permissions/rules.ts';
import type { Env, Mode, Rule } from '#lib/sim/permissions/types.ts';
import type { SkillDef } from './define.ts';

export function injectedCheck(
	def: SkillDef,
	rules: Rule[],
	mode: Mode,
	env: Env,
	vars: Record<string, string> = {}
): (command: string) => 'allow' | 'ask' | 'deny' {
	const granted = rulesOf(
		{
			allow: def.allowedTools.map((t) =>
				t.replace(/\$\{(CLAUDE_[A-Z_]+)\}/g, (all, v: string) => vars[v] ?? all)
			)
		},
		'project'
	);
	return (command) => decide({ tool: 'Bash', command }, [...rules, ...granted], mode, env).decision;
}
