// The player's narration: one caption per trace event, filled from the event. Pure, like the lab's
// why.ts: the page only shows what this returns. Permission reasons are worded by the shared i18n
// (`perm.reason.*`, `lab.reason.*`), read from the dictionaries directly so tests can run it.

import de from '#lib/i18n/de.ts';
import en from '#lib/i18n/en.ts';
import type { Lang, Localized } from '#lib/i18n/langs.ts';
import { shortPath } from '#lib/lab/files.ts';
import type { Setup } from '#lib/lab/setup.ts';
import type { Mention } from '#lib/sim/mentions/mentions.ts';
import { callLabel } from '#lib/sim/permissions/call.ts';
import { levelFile } from '#lib/sim/settings/resolve.ts';
import type { Trace, TraceEvent } from '#lib/sim/session/run.ts';
import { prompts, says } from './script.ts';
import { fill, text } from './text.ts';

export interface Caption {
	title: string;
	text: string;
	/** For a tool call: what it came to, for the chip colour. */
	tone?: 'good' | 'ask' | 'critical';
}

const dict = { en, de };
type Key = keyof typeof en;
const msg = (lang: Lang, key: string, vars: Record<string, string | number> = {}) =>
	fill(dict[lang][key as Key] ?? key, vars);

export const num = (lang: Lang, n: number) =>
	Math.round(n).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

/** A list in running text: "a, b and c". */
export function listOf(lang: Lang, items: string[]): string {
	if (items.length <= 1) return items.join('');
	return `${items.slice(0, -1).join(', ')} ${lang === 'de' ? 'und' : 'and'} ${items.at(-1)}`;
}

type ToolEvent = Extract<TraceEvent, { kind: 'tool' }>;

/** Why a call got its decision, in a sentence. */
export function reasonText(e: ToolEvent, lang: Lang): string {
	const r = e.outcome.reason;
	if (r === 'hookDeny' || r === 'hookAsk' || r === 'hookAllow') return msg(lang, `lab.reason.${r}`);
	const call = e.outcome.call;
	return msg(lang, `perm.reason.${r}`, {
		rule: e.outcome.rule?.text ?? '',
		path: 'path' in call ? call.path : ''
	});
}

/** What one `@` brought in, in a sentence (sim/mentions). */
export function mentionText(m: Mention, setup: Pick<Setup, 'cwd' | 'home'>, lang: Lang): string {
	const C = text[lang].cap;
	const path = shortPath(setup, m.path);
	if (m.kind === 'pathOnly')
		return fill(C.mention.pathOnly, { path, why: C.mentionWhy[m.reason!] });
	return fill(C.mention[m.kind], {
		path,
		tokens: num(lang, m.tokens),
		n: m.listing?.length ?? 0
	});
}

/** The words of a script: your prompts and Claude's texts, by turn and step id. */
export interface Words {
	prompts: Record<string, Localized>;
	says: Record<string, Localized>;
}

/** A caption for one event. `words` default to the Explorer's script; a module passes its own. */
export function caption(
	e: TraceEvent,
	trace: Trace,
	setup: Pick<Setup, 'cwd' | 'home'>,
	lang: Lang,
	words: Words = { prompts, says }
): Caption {
	const L = text[lang];
	const C = L.cap;
	const files = (paths: string[]) =>
		listOf(
			lang,
			paths.map((p) => shortPath(setup, p))
		);

	switch (e.kind) {
		case 'start': {
			const modeFrom =
				e.modeFrom === 'flag'
					? C.modeFlag
					: e.modeFrom === 'default'
						? C.modeDefault
						: fill(C.modeFile, { file: levelFile[e.modeFrom] });
			const hook = e.hooks.effect.context.length ? C.startHook : '';
			return {
				title: C.startTitle,
				text:
					fill(C.start, { mode: e.mode, modeFrom, files: files(e.memory.map((m) => m.path)) }) +
					hook
			};
		}
		case 'prompt': {
			const before =
				(e.switchedFrom ? fill(C.switched, { from: e.switchedFrom, mode: e.mode }) : '') +
				(e.blocked ? C.blocked : '');
			const mentions = e.mentions.map((m) => ' ' + mentionText(m, setup, lang)).join('');
			const loads = e.memory.length
				? fill(C.mentionLoads, { files: files(e.memory.map((m) => m.path)) })
				: '';
			return {
				title: C.promptTitle,
				text: before + `“${words.prompts[e.id]?.[lang] ?? e.id}”` + mentions + loads
			};
		}
		case 'tool': {
			const answer = e.answer ? L.answer[e.answer] : '';
			const head = e.sessionApproved
				? C.sessionApproved
				: e.status === 'approved' || e.status === 'refused'
					? fill(C[e.status], { answer })
					: C[e.status];
			const parts = [head];
			if (!e.sessionApproved && e.status !== 'refused') parts.push(reasonText(e, lang) + ' ');
			if (e.failed) parts.push(C.failed);
			if (e.saved.length) parts.push(fill(C.saves, { rules: e.saved.join(', ') }));
			if (e.memory.length) parts.push(fill(C.loads, { files: files(e.memory.map((m) => m.path)) }));
			if (e.post?.effect.context.length)
				parts.push(fill(C.postContext, { event: e.post.effect.event }));
			if (e.endsTurn && e.status !== 'canceled') parts.push(C.ends);
			else if (e.status === 'denied' || e.status === 'refused') parts.push(C.goesOn);
			const tone =
				e.status === 'denied' || e.status === 'refused' || e.status === 'canceled'
					? 'critical'
					: e.prompt
						? 'ask'
						: 'good';
			return { title: callLabel(e.call), text: parts.join('').trim(), tone };
		}
		case 'say':
			return { title: C.sayTitle, text: words.says[e.id]?.[lang] ?? e.id };
		case 'queued':
			return {
				title: C.queuedTitle,
				text: C.queued + `“${words.prompts[e.id]?.[lang] ?? e.id}”`
			};
		case 'compact':
			return {
				title: C.compactTitle,
				text:
					fill(C.compact, {
						before: num(lang, e.tokensBefore),
						trigger: num(lang, trace.window.triggerAt),
						n: e.dropped.length
					}) + (e.hooks.effect.context.length ? C.compactHook : '')
			};
		case 'stop': {
			if (e.by === 'you') {
				const esc = trace.events.some(
					(x) => x.turn === e.turn && x.kind === 'tool' && x.status === 'canceled'
				);
				return { title: C.stopTitle, text: esc ? C.stopEsc : C.stopYou };
			}
			const n = e.hooks?.selection.runs.length ?? 0;
			const rest = e.continues ? C.stopBlocked : n ? fill(C.stopHooks, { n }) : C.stopNoHooks;
			return { title: C.stopTitle, text: C.stopClaude + rest };
		}
	}
}
