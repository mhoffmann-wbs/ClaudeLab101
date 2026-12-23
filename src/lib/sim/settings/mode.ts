// The permission mode a session starts in (permission-modes#switch-permission-modes): `--permission-mode`
// if given, else `permissions.defaultMode` from the effective settings, else default. A defaultMode
// the permission simulator doesn't model (`auto`) starts in default here, and the result says so.

import { modes, type Mode, type Source } from '../permissions/types.ts';
import { valueAt, type Resolved } from './resolve.ts';

export interface StartingMode {
	mode: Mode;
	/** Where the mode came from: the flag, a settings level, or nothing set. */
	modeFrom: 'flag' | Source | 'default';
	/** A defaultMode the simulator leaves out (e.g. `auto`), started as default instead. */
	modeUnmodelled?: string;
}

export function startingMode(resolved: Resolved, flag?: Mode): StartingMode {
	if (flag) return { mode: flag, modeFrom: 'flag' };
	const value = valueAt(resolved, 'permissions.defaultMode');
	if (typeof value !== 'string') return { mode: 'default', modeFrom: 'default' };
	const from = resolved.from['permissions.defaultMode'];
	if ((modes as string[]).includes(value)) return { mode: value as Mode, modeFrom: from };
	return { mode: 'default', modeFrom: from, modeUnmodelled: value };
}
