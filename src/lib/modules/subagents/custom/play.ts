// Everything the lesson shows for one setup, through sim/agents.

import {
	parseAgentFile,
	resolveAgents,
	type AgentDef,
	type Parsed
} from '#lib/sim/agents/define.ts';
import { subagentMode, type AgentMode } from '#lib/sim/agents/mode.ts';
import { subagentModel } from '#lib/sim/agents/model.ts';
import { toolPool } from '#lib/sim/agents/tools.ts';
import { MAIN_MODEL, PROJECT_PATH, USER_PATH, userFile } from './examples.ts';

export interface Setup {
	project: string;
	withUser: boolean;
	main: AgentMode;
	background: boolean;
}

export function play(s: Setup) {
	const parsed: Parsed[] = [parseAgentFile(s.project, 'project', PROJECT_PATH)];
	if (s.withUser) parsed.push(parseAgentFile(userFile, 'user', USER_PATH));
	const registry = resolveAgents(parsed);
	const def: AgentDef | undefined = registry.agents.get('fare-reviewer');
	if (!def) return { registry, def };
	return {
		registry,
		def,
		model: subagentModel({ parent: MAIN_MODEL, definition: def.model }),
		mode: subagentMode(s.main, def.permissionMode),
		pool: toolPool(def, { background: s.background })
	};
}
