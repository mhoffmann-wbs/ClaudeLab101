// The mode a session starts in, from the effective `permissions.defaultMode`
// (settings-reference#permissions-defaultmode). `auto` needs the classifier and isn't simulated, so it
// and any unknown value fall back to `default`; `startModeFrom` tells the UI which file set it.

import { modes, type Mode, type Source } from '#lib/sim/permissions/types.ts';
import { valueAt, type Resolved } from '#lib/sim/settings/resolve.ts';

export function startMode(r: Resolved): Mode {
	const v = valueAt(r, 'permissions.defaultMode');
	return modes.includes(v as Mode) ? (v as Mode) : 'default';
}

export function startModeFrom(r: Resolved): Source | undefined {
	return modes.includes(valueAt(r, 'permissions.defaultMode') as Mode)
		? r.from['permissions.defaultMode']
		: undefined;
}
