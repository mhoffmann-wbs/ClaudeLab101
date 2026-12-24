// All missions in play order: chapter order, then the order in each chapter file.
import { chapters } from '#lib/modules/chapters.ts';
import automation from './automation.ts';
import claude from './claude.ts';
import firstSession from './first-session.ts';
import hooks from './hooks.ts';
import mcp from './mcp.ts';
import memory from './memory.ts';
import permissions from './permissions.ts';
import plugins from './plugins.ts';
import prompting from './prompting.ts';
import skills from './skills.ts';
import subagents from './subagents.ts';
import workflows from './workflows.ts';
import type { Mission } from './types.ts';

export type { Check, Goal, Mission } from './types.ts';

const all = [
	...claude,
	...prompting,
	...firstSession,
	...permissions,
	...memory,
	...workflows,
	...skills,
	...subagents,
	...hooks,
	...mcp,
	...plugins,
	...automation
];

export const missions: Mission[] = chapters.flatMap((c) => all.filter((m) => m.chapter === c.id));

export function getMission(id: string): Mission | undefined {
	return missions.find((m) => m.id === id);
}

export function missionsOf(chapter: string): Mission[] {
	return missions.filter((m) => m.chapter === chapter);
}
