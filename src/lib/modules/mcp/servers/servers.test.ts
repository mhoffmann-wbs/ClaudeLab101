// Pins what mcp/servers claims, through sim/mcp (play.ts).

import { describe, expect, it } from 'vitest';
import { tries } from './examples.ts';
import { initial, play, type Setup } from './play.ts';

const base: Setup = initial;
const get = (s: Setup, name: string) => play(s).servers.find((x) => x.def.name === name)!;

describe('mcp/servers', () => {
	it('trusted: timetable connects through the project file’s approval, tickets asks', () => {
		expect(get(base, 'timetable')).toMatchObject({
			status: 'connects',
			approval: 'enabledBy',
			approvalFrom: 'project'
		});
		expect(get(base, 'tickets')).toMatchObject({ status: 'asks', approval: 'nobody' });
	});

	it('without TICKETS_TOKEN the header keeps ${TICKETS_TOKEN} and Claude Code warns; the URL takes its default', () => {
		const t = get(base, 'tickets');
		expect(t.expanded.headers).toEqual({ Authorization: 'Bearer ${TICKETS_TOKEN}' });
		expect(t.warnings).toEqual([{ kind: 'missingVar', detail: 'TICKETS_TOKEN' }]);
		expect(t.expanded.url).toBe('https://tickets.nighttrain.example/mcp');
		const set = get({ ...base, token: true }, 'tickets');
		expect(set.expanded.headers).toEqual({ Authorization: 'Bearer nt_live_4f9c' });
		expect(set.warnings).toEqual([]);
	});

	it('try 1: untrusted, the committed approval is ignored and timetable asks too', () => {
		const l = play({ ...base, trusted: false });
		expect(l.servers.map((s) => s.status)).toEqual(['asks', 'asks']);
		expect(l.ignored).toEqual([
			{ source: 'project', key: 'enabledMcpjsonServers', reason: 'untrusted' }
		]);
	});

	it('claude -p can’t ask: both connect, tickets without any approval', () => {
		expect(get({ ...base, headless: true }, 'tickets')).toMatchObject({
			status: 'connects',
			approval: 'headless'
		});
	});

	it('try 2: disabledMcpjsonServers rejects tickets, under claude -p as well', () => {
		for (const headless of [false, true])
			expect(get({ ...base, settings: tries.rejectTickets, headless }, 'tickets')).toMatchObject({
				status: 'rejected',
				approvalFrom: 'project'
			});
	});

	it('try 3: your local entry wins as a whole: staging URL, no header, no approval, a conflict warning', () => {
		const t = get({ ...base, withLocal: true }, 'tickets');
		expect(t.def.scope).toBe('local');
		expect(t).toMatchObject({ status: 'connects', approval: 'notProject' });
		expect(t.expanded.url).toBe('https://staging.tickets.nighttrain.example/mcp');
		expect(t.expanded.headers).toBeUndefined();
		expect(t.shadows.map((d) => d.scope)).toEqual(['project']);
		expect(t.warnings).toEqual([{ kind: 'conflict', detail: 'project' }]);
	});
});

describe('mcp/servers terminal task', () => {
	it('the content adds the server with the command examples.ts names', async () => {
		const { readFileSync } = await import('node:fs');
		const { addCommand } = await import('./examples.ts');
		for (const lang of ['en', 'de'])
			expect(readFileSync(`${import.meta.dirname}/content.${lang}.md`, 'utf8')).toContain(
				`start="${addCommand} && claude --permission-mode default"`
			);
	});
});
