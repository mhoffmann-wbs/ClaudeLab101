// Everything the lesson shows for one setup, through sim/styles (and sim/context for token
// estimates). A switch during the session keeps the system prompt the session started with
// (prompt-caching#changing-output-style: the request still reads it from the cache); the lesson's
// session starts in Default.

import { estimateTokens } from '#lib/sim/context/budget.ts';
import {
	builtIns,
	catalog,
	follows,
	pick,
	placement,
	systemPrompt,
	type Reader
} from '#lib/sim/styles/styles.ts';
import { STYLE_FILE_NAME, type Model, type Simple } from './examples.ts';

export interface Setup {
	file: string;
	how: 'command' | 'setting';
	value: string;
	model: Model;
	simple: Simple;
	when: 'start' | 'switch';
}

export const readers: Reader[] = ['main', 'fork', 'subagent'];

export function play(s: Setup) {
	const styles = catalog([{ dir: '', fileName: STYLE_FILE_NAME, text: s.file }]);
	const custom = styles[styles.length - 1];
	const picked = pick(styles, { how: s.how, value: s.value });
	const style = picked.style;
	const where = placement(s.when);
	const env = s.simple || undefined;
	const prompt = systemPrompt(where === 'systemPrompt' ? style : builtIns[0], s.model, env);
	const instructions = style.builtIn ? undefined : style.body;
	return {
		/** What `/output-style` with no argument lists. */
		listed: styles.map((st) => st.name),
		custom,
		picked,
		style,
		where,
		prompt,
		/** On the full prompt, what this style would do to the coding section if picked at the start. */
		atStart: systemPrompt(style, s.model, env),
		adds: style.builtIn ? style.name !== 'default' : true,
		instructions,
		instructionTokens: instructions ? estimateTokens(instructions) : 0,
		follows: readers.map((r) => ({
			reader: r,
			yes: follows(r) && (style.name !== 'default' || !style.builtIn)
		}))
	};
}
