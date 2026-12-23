// The `hooks` key of the effective settings, as sim/hooks reads it: each matcher group with the
// settings level it comes from (hooks#hook-locations), and the switches that turn hooks off
// (hooks#disable-or-remove-hooks, settings-reference#allowmanagedhooksonly).

import { valueAt, type Json, type Resolved } from '../settings/resolve.ts';
import { hookEvents, type Handler, type HookConfig } from './run.ts';

const isObject = (v: Json | undefined): v is { [key: string]: Json } =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

export function hookConfig(resolved: Resolved): HookConfig {
	const raw = valueAt(resolved, 'hooks');
	const hooks: HookConfig['hooks'] = {};
	const sources: HookConfig['sources'] = {};
	if (isObject(raw))
		for (const event of hookEvents) {
			const groups = raw[event];
			if (!Array.isArray(groups)) continue;
			// A group without a `hooks` list has nothing to run.
			hooks[event] = groups.map((g) => ({
				matcher: isObject(g) && typeof g.matcher === 'string' ? g.matcher : undefined,
				hooks: (isObject(g) && Array.isArray(g.hooks)
					? g.hooks.filter((h) => isObject(h) && typeof h.command === 'string')
					: []) as unknown as Handler[]
			}));
			sources[event] = resolved.entriesFrom[`hooks.${event}`];
		}
	const managed = (path: string) =>
		valueAt(resolved, path) === true && resolved.from[path] === 'managed';
	return {
		hooks,
		sources,
		disableAllHooks: valueAt(resolved, 'disableAllHooks') === true,
		disableAllHooksManaged: managed('disableAllHooks'),
		allowManagedHooksOnly: managed('allowManagedHooksOnly')
	};
}
