// What the `/` menu shows while you type, and what Enter does with the line.
// Docs: commands (intro: a command only at the start of the message, the rest as its arguments; queued
// while Claude responds, though some such as `/status`, `/tasks`, `/usage` run at once; the catalog
// marks only those), commands#how-the-command-menu-matches-
// what-you-type (highlighting from the start of a name or alias or a word within it, ignoring `:`, `_`,
// `-`; after a typo nothing is highlighted and Enter reports Unknown command; hidden commands only on
// their full name). The highlighting rules need v2.1.236 (CC_VERSION is newer).
//
// Assumed (the docs don't say): the order of several matches (an exact name or alias first, then a
// match from the start of a name, then from a word within it, then alphabetical); what counts as a
// close match after a typo (at most one edit, a swap of two neighbours counting as one, against a name,
// an alias or their first letters, from three letters on); that the menu only filters while you type
// the name, so a line with arguments needs the full name or an alias; names compared in lower case.
// Left out: stacking skills (skills/skill-md), dialog commands opening at once in fullscreen, `!` and
// `#` at the start of a line, the menu's keyboard navigation.

import { commands, findCommand, type Command } from './catalog.ts';

export type MatchKind = 'exact' | 'start' | 'word';

export interface MenuItem {
	command: Command;
	/** The name or alias that matched. */
	via: string;
	match: MatchKind;
}

export interface Menu {
	query: string;
	items: MenuItem[];
	/** The top suggestion Enter runs; none after a typo or with no letters typed. */
	highlighted?: MenuItem;
	/** No rule matched, so `items` are close matches (a typo). */
	typo: boolean;
}

const strip = (s: string) => s.toLowerCase().replace(/[:_-]/g, '');

/** How `query` matches one name: whole, from its start, or from a word within it. */
export function matchName(query: string, name: string): MatchKind | undefined {
	const q = strip(query);
	if (!q) return undefined;
	const n = strip(name);
	if (n === q) return 'exact';
	if (n.startsWith(q)) return 'start';
	for (let i = 1; i < name.length; i++) {
		if (/[:_-]/.test(name[i - 1]) && strip(name.slice(i)).startsWith(q)) return 'word';
	}
	return undefined;
}

const rank: Record<MatchKind, number> = { exact: 0, start: 1, word: 2 };

/** Optimal string alignment distance (a swap of two neighbours is one edit). */
function distance(a: string, b: string): number {
	const d = Array.from({ length: a.length + 1 }, (_, i) =>
		Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
	);
	for (let i = 1; i <= a.length; i++) {
		for (let j = 1; j <= b.length; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
				d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
			}
		}
	}
	return d[a.length][b.length];
}

function close(query: string, name: string): boolean {
	const q = strip(query);
	const n = strip(name);
	return q.length >= 3 && (distance(q, n) <= 1 || distance(q, n.slice(0, q.length)) <= 1);
}

const names = (c: Command) => [c.name, ...c.aliases];

/** The menu for the letters typed after `/` (no space yet). */
export function menu(query: string): Menu {
	const q = query.toLowerCase();
	if (!q) {
		const items = commands
			.filter((c) => !c.hidden)
			.map((c) => ({ command: c, via: c.name, match: 'start' as const }));
		return { query, items: sortItems(items), typo: false };
	}
	const items: MenuItem[] = [];
	for (const c of commands) {
		// A hidden command is listed only once its full name (or an alias) is typed.
		if (c.hidden) {
			const full = names(c).find((n) => n === q);
			if (full) items.push({ command: c, via: full, match: 'exact' });
			continue;
		}
		let best: MenuItem | undefined;
		for (const n of names(c)) {
			const m = matchName(q, n);
			if (m && (!best || rank[m] < rank[best.match])) best = { command: c, via: n, match: m };
		}
		if (best) items.push(best);
	}
	if (items.length) {
		const sorted = sortItems(items);
		return { query, items: sorted, highlighted: sorted[0], typo: false };
	}
	const near = commands
		.filter((c) => !c.hidden)
		.flatMap((c) => {
			const n = names(c).find((x) => close(q, x));
			return n ? [{ command: c, via: n, match: 'start' as const }] : [];
		});
	return { query, items: sortItems(near), typo: near.length > 0 };
}

function sortItems(items: MenuItem[]): MenuItem[] {
	return [...items].sort(
		(a, b) => rank[a.match] - rank[b.match] || a.command.name.localeCompare(b.command.name)
	);
}

export type Submitted =
	/** Not a command: the line goes to Claude as a prompt. `mentions` = a command later in the line. */
	| { type: 'prompt'; mentions?: Command }
	| {
			type: 'run';
			command: Command;
			/** How the name was found: typed in full, an alias, or the menu's highlighted suggestion. */
			via: 'name' | 'alias' | 'highlight';
			args: string;
			/** `queued` = waits until Claude's current turn ends. */
			when: 'now' | 'queued';
	  }
	/** Unknown command: nothing runs. `close` = what the menu still listed. */
	| { type: 'unknown'; token: string; close: Command[] };

/** Press Enter on `line`; `responding` = Claude is in the middle of a turn. */
export function submit(line: string, responding = false): Submitted {
	if (!line.startsWith('/')) {
		const later = line.match(/(?:^|\s)\/([a-z][a-z:_-]*)/i);
		return { type: 'prompt', mentions: later ? findCommand(later[1].toLowerCase()) : undefined };
	}
	const space = line.search(/\s/);
	const token = (space < 0 ? line.slice(1) : line.slice(1, space)).toLowerCase();
	const args = space < 0 ? '' : line.slice(space).trim();
	const run = (command: Command, via: 'name' | 'alias' | 'highlight'): Submitted => ({
		type: 'run',
		command,
		via,
		args,
		when: responding && !command.immediate ? 'queued' : 'now'
	});

	const exact = token ? findCommand(token) : undefined;
	if (exact) return run(exact, exact.name === token ? 'name' : 'alias');
	const m = menu(token);
	if (space < 0 && m.highlighted) return run(m.highlighted.command, 'highlight');
	return { type: 'unknown', token, close: m.typo ? m.items.map((i) => i.command) : [] };
}
