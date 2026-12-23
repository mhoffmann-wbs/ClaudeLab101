// Pins sim/styles to the output-styles page (and env-vars, prompt-caching, context-window).

import { describe, expect, it } from 'vitest';
import {
	builtIns,
	catalog,
	follows,
	fullByDefault,
	parseStyle,
	pick,
	placement,
	promptKind,
	systemPrompt
} from './styles.ts';

// #create-a-custom-output-style: the docs' example.
const diagrams = `---
name: Diagrams first
description: Lead every explanation with a diagram
keep-coding-instructions: true
---

When explaining code, architecture, or data flow, start with a Mermaid diagram showing the structure, then explain in prose.

## Diagram conventions

Use \`flowchart TD\` for control flow and \`sequenceDiagram\` for request paths. Keep diagrams under 15 nodes.
`;

describe('style files (#frontmatter)', () => {
	it('reads the docs’ example', () => {
		const s = parseStyle(diagrams, 'diagrams.md');
		expect(s).toMatchObject({
			name: 'Diagrams first',
			description: 'Lead every explanation with a diagram',
			keepCodingInstructions: true,
			builtIn: false,
			frontmatter: 'ok',
			unknown: []
		});
		expect(s.body).toMatch(/^When explaining code/);
		expect(s.body).toMatch(/under 15 nodes\.$/);
	});

	it('the file name is the style name unless name sets one; keep-coding-instructions defaults to false', () => {
		const s = parseStyle('Answer like a timetable.', 'timetable.md');
		expect(s).toMatchObject({
			name: 'timetable',
			keepCodingInstructions: false,
			frontmatter: 'none'
		});
		expect(s.body).toBe('Answer like a timetable.');
	});

	it('a misspelled field is ignored', () => {
		const s = parseStyle('---\nkeep_coding_instructions: true\n---\nx', 'a.md');
		expect(s.keepCodingInstructions).toBe(false);
		expect(s.unknown).toEqual(['keep_coding_instructions']);
	});

	it('YAML that doesn’t parse: the style loads under its file name with no fields set', () => {
		const s = parseStyle('---\nname: X\n\tkeep-coding-instructions: true\n---\nbody', 'broken.md');
		expect(s).toMatchObject({
			name: 'broken',
			keepCodingInstructions: false,
			frontmatter: 'yamlError'
		});
		expect(s.body).toBe('body');
	});
});

describe('which styles you can pick', () => {
	it('Default and the four built-ins come first', () => {
		expect(catalog([]).map((s) => s.name)).toEqual([
			'default',
			'Proactive',
			'Concise',
			'Explanatory',
			'Learning'
		]);
	});

	it('#create-a-custom-output-style: nested project folders up to the root load; the closest one wins a name', () => {
		const files = [
			{ dir: '', fileName: 'notes.md', text: '---\nname: Notes\n---\nroot' },
			{ dir: 'src', fileName: 'notes.md', text: '---\nname: Notes\n---\nsrc' },
			{ dir: 'migrations', fileName: 'm.md', text: 'm' }
		];
		const fromSrc = catalog(files, 'src');
		expect(fromSrc.find((s) => s.name === 'Notes')!.body).toBe('src');
		expect(fromSrc.find((s) => s.name === 'm')).toBeUndefined();
		expect(catalog(files, '').find((s) => s.name === 'Notes')!.body).toBe('root');
	});
});

describe('#change-your-output-style', () => {
	const styles = catalog([{ dir: '', fileName: 'diagrams.md', text: diagrams }]);

	it('/output-style ignores case and saves the choice to settings.local.json', () => {
		expect(pick(styles, { how: 'command', value: 'concise' })).toMatchObject({
			style: { name: 'Concise' },
			unknown: false,
			saves: { file: '.claude/settings.local.json', outputStyle: 'Concise' }
		});
		expect(pick(styles, { how: 'command', value: 'DIAGRAMS FIRST' }).style.name).toBe(
			'Diagrams first'
		);
	});

	it('the outputStyle field must match the case', () => {
		expect(pick(styles, { how: 'setting', value: 'Explanatory' }).style.name).toBe('Explanatory');
		const lower = pick(styles, { how: 'setting', value: 'explanatory' });
		expect(lower).toMatchObject({ unknown: true, style: { name: 'default' } });
	});

	it('a switch mid-session arrives as a message; at the start it is in the system prompt', () => {
		expect(placement('start')).toBe('systemPrompt');
		expect(placement('switch')).toBe('message');
	});
});

describe('#how-output-styles-work', () => {
	const custom = parseStyle('---\nname: T\n---\nx', 't.md');
	const kept = { ...custom, keepCodingInstructions: true };

	it('env-vars: full prompt up to Haiku 4.5, Sonnet 5 and Opus 4.7, the shorter one after', () => {
		for (const m of [
			'claude-haiku-4-5',
			'claude-sonnet-4-6',
			'claude-sonnet-5',
			'claude-opus-4-7',
			'claude-opus-4-6[1m]'
		])
			expect(fullByDefault(m), m).toBe(true);
		for (const m of [
			'claude-opus-5-5',
			'claude-sonnet-5-5',
			'claude-haiku-5-5',
			'claude-fable-5-2'
		])
			expect(fullByDefault(m), m).toBe(false);
	});

	it('CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT: 1 = shorter, 0/false/no/off = full, on any model', () => {
		expect(promptKind('claude-sonnet-4-6', '1')).toEqual({ kind: 'short', why: 'env' });
		for (const v of ['0', 'false', 'no', 'off'])
			expect(promptKind('claude-opus-5-5', v)).toEqual({ kind: 'full', why: 'env' });
	});

	it('on the full prompt a custom style drops the coding section unless keep-coding-instructions', () => {
		expect(systemPrompt(custom, 'claude-sonnet-4-6')).toMatchObject({
			kind: 'full',
			coding: false,
			codingWhy: 'dropped',
			styleInstructions: true
		});
		expect(systemPrompt(kept, 'claude-sonnet-4-6')).toMatchObject({
			coding: true,
			codingWhy: 'kept'
		});
	});

	it('the shorter prompt has no coding section, so the field changes nothing there', () => {
		expect(systemPrompt(custom, 'claude-opus-5-5')).toEqual(systemPrompt(kept, 'claude-opus-5-5'));
		expect(systemPrompt(kept, 'claude-opus-5-5')).toMatchObject({
			coding: false,
			codingWhy: 'shortPrompt'
		});
		expect(systemPrompt(kept, 'claude-opus-5-5', '0')).toMatchObject({
			kind: 'full',
			coding: true
		});
	});

	it('built-in styles keep the coding instructions; Default adds no style instructions', () => {
		const [def, proactive] = builtIns;
		expect(systemPrompt(def, 'claude-sonnet-4-6')).toMatchObject({
			coding: true,
			styleInstructions: false
		});
		expect(systemPrompt(proactive, 'claude-sonnet-4-6')).toMatchObject({
			coding: true,
			styleInstructions: true
		});
	});

	it('the main conversation and a fork follow the style, other subagents don’t', () => {
		expect([follows('main'), follows('fork'), follows('subagent')]).toEqual([true, true, false]);
	});
});
