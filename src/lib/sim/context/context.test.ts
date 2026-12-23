// sim/context against the docs: the timeline's token table (context-window#what-the-timeline-shows)
// and the auto-compact window rules (model-config#context-window-and-auto-compaction).

import { describe, expect, it } from 'vitest';
import {
	compact,
	compactWindow,
	parseEnvWindow,
	parseWindow,
	usage,
	wouldCompact
} from './budget.ts';
import type { ContextItem, Part } from './budget.ts';

const row = (label: string, part: Part, tokens: number, startup = false): ContextItem => ({
	label,
	part,
	tokens,
	startup
});

/** The docs' example session, row by row. */
const session: ContextItem[] = [
	row('System prompt', 'system', 4200, true),
	row('Auto memory (MEMORY.md)', 'memory', 680, true),
	row('Environment info', 'system', 280, true),
	row('MCP tool names', 'tools', 120, true),
	row('Skill descriptions', 'tools', 450, true),
	row('~/.claude/CLAUDE.md', 'memory', 320, true),
	row('Project CLAUDE.md', 'memory', 1800, true),
	row('Your prompt', 'prompt', 45),
	row('Read src/api/auth.ts', 'toolResult', 2400),
	row('Read src/lib/tokens.ts', 'toolResult', 1100),
	row('Rule api-conventions.md', 'memory', 380),
	row('Read middleware.ts', 'toolResult', 1800),
	row('Read auth.test.ts', 'toolResult', 1600),
	row('Rule testing.md', 'memory', 290),
	row('Search for refreshToken', 'toolResult', 600),
	row("Claude's analysis", 'response', 800),
	row('Edit auth.ts', 'toolCall', 400),
	row('Prettier hook output', 'hook', 120),
	row('Edit auth.test.ts', 'toolCall', 600),
	row('Prettier hook output', 'hook', 100),
	row('npm test output', 'toolResult', 1200),
	row("Claude's summary of its changes", 'response', 400),
	row('Your follow-up prompt', 'prompt', 40),
	row("Claude's call to the subagent", 'toolCall', 80),
	row("Subagent's summary", 'toolResult', 420),
	row("Claude's response", 'response', 1200),
	row('!git status and its output', 'toolResult', 180),
	row('/commit-push skill body', 'skill', 620)
];

describe('the timeline (context-window#what-the-timeline-shows)', () => {
	it('22,225 tokens before /compact', () => {
		expect(usage(session).total).toBe(22_225);
	});

	it('10,195 after: startup rows, a 1,725-token summary and the skill body', () => {
		const after = compact(session, 1725);
		expect(usage(after).total).toBe(10_195);
		expect(after.map((i) => i.label)).toContain('/commit-push skill body');
		// Path-scoped rules loaded on demand are summarized away (#what-survives-compaction).
		expect(after.map((i) => i.label)).not.toContain('Rule testing.md');
	});
});

describe('the auto-compact window (model-config#set-the-auto-compact-window)', () => {
	it('sizes: tokens, k/M, bare 100–1000 = thousands, at least 100K', () => {
		expect(parseWindow('200000')).toBe(200_000);
		expect(parseWindow('500k')).toBe(500_000);
		expect(parseWindow('1M')).toBe(1_000_000);
		expect(parseWindow('200')).toBe(200_000);
		expect(parseWindow('50k')).toBeUndefined();
	});

	it('the env variable: a bare number is tokens, below 100K it becomes 100K', () => {
		expect(parseEnvWindow('200')).toBe(100_000);
		expect(parseEnvWindow('200k')).toBe(200_000);
		expect(parseEnvWindow('lots')).toBeUndefined();
	});

	it('defaults: auto = 400K on native-1M models (about 367K), 200K for 4.6 or with 1M disabled', () => {
		expect(compactWindow({ model: 'claude-opus-5-5' })).toEqual({
			window: 400_000,
			triggerAt: 367_000,
			source: 'auto'
		});
		expect(compactWindow({ model: 'claude-sonnet-4-6' }).window).toBe(200_000);
		expect(compactWindow({ model: 'claude-sonnet-4-6[1m]' }).window).toBe(1_000_000);
		expect(compactWindow({ model: 'claude-sonnet-5-5', disable1M: true })).toMatchObject({
			window: 200_000,
			source: 'default200K'
		});
	});

	it('/autocompact 1M: compaction at about 967K', () => {
		expect(compactWindow({ model: 'claude-opus-5-5', perModel: parseWindow('1M') }).triggerAt).toBe(
			967_000
		);
	});

	it('precedence: env > flag > /autocompact > autoCompactWindow; capped at the model window', () => {
		const all = {
			model: 'claude-opus-5-5',
			env: '300k',
			flag: '500k',
			perModel: 600_000,
			setting: 700_000
		};
		expect(compactWindow(all)).toMatchObject({ window: 300_000, source: 'env' });
		expect(compactWindow({ ...all, env: undefined })).toMatchObject({
			window: 500_000,
			source: 'flag'
		});
		expect(compactWindow({ ...all, env: 'lots', flag: undefined })).toMatchObject({
			source: 'perModel'
		});
		expect(compactWindow({ model: 'claude-opus-5-5', setting: 200_000 })).toMatchObject({
			source: 'setting'
		});
		expect(compactWindow({ model: 'claude-sonnet-4-6', flag: '500k' }).window).toBe(200_000);
	});

	it('wouldCompact: the sample session is far from any window', () => {
		expect(wouldCompact(session, compactWindow({ model: 'claude-opus-5-5' }))).toBe(false);
		const big = [...session, row('Huge log', 'toolResult', 350_000)];
		expect(wouldCompact(big, compactWindow({ model: 'claude-opus-5-5' }))).toBe(true);
	});
});
