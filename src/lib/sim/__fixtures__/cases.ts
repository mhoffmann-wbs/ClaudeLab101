// The cases scripts/record.mjs records with a real `claude -p` in a temp copy of the starter repo,
// and fixtures.test.ts replays through the simulator. One case = one settings file, one mode and one
// tool call that the prompt asks Claude to make. record.mjs runs this file with Node's type stripping, so
// imports need their `.ts` extension and no `#lib` alias.
//
// A run uses `--permission-prompts none` (v2.1.259+), so a call that would ask is denied instead:
// a recorded run tells "runs" from "doesn't run", not ask from deny. See
// https://code.claude.com/docs/en/headless#turn-off-permission-prompts-in-unattended-runs

import { settings as allowDenySettings } from '../../modules/permissions/allow-deny/examples.ts';
import type { Mode, ToolCall } from '../permissions/types.ts';

export interface RecordCase {
	id: string;
	/** Written to `.claude/settings.json` in the temp repo (the only settings source loaded). */
	settings: { permissions: { allow?: string[]; ask?: string[]; deny?: string[] } };
	mode: Mode;
	call: ToolCall;
}

/** The settings of permissions/allow-deny (also lab/allow-deny.json). */
const allowDeny = JSON.parse(allowDenySettings) as RecordCase['settings'];

export const cases: RecordCase[] = [
	{
		id: 'bash-allow-rule',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Bash', command: 'npm run test' }
	},
	{
		id: 'bash-no-rule',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Bash', command: 'npm test' }
	},
	{
		id: 'bash-ask-rule',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Bash', command: 'npm run db:migrate' }
	},
	{
		id: 'bash-deny-rule',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Bash', command: 'git push origin main' }
	},
	{
		id: 'bash-compound-deny',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Bash', command: 'npm run test && git push' }
	},
	{
		id: 'bash-read-only',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Bash', command: 'git status' }
	},
	{
		id: 'read-deny-rule',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Read', path: '.env' }
	},
	{
		id: 'edit-default',
		settings: allowDeny,
		mode: 'default',
		call: { tool: 'Edit', path: 'src/fares.ts' }
	},
	{
		id: 'edit-accept-edits',
		settings: allowDeny,
		mode: 'acceptEdits',
		call: { tool: 'Edit', path: 'src/fares.ts' }
	}
];

/** The prompt that makes Claude attempt exactly this call. */
export function promptFor(call: ToolCall): string {
	const tail = 'Make only this one tool call, do not retry or work around a refusal, then stop.';
	if ('command' in call)
		return `Run this exact shell command with the Bash tool: ${call.command}\n${tail}`;
	if ('path' in call && call.tool === 'Read')
		return `Read the file ${call.path} with the Read tool.\n${tail}`;
	if ('path' in call && call.tool === 'Edit')
		return `Read ${call.path}, then use the Edit tool to append " (edited)" to its first line.\nMake only these two tool calls, do not retry or work around a refusal, then stop.`;
	throw new Error(`No prompt for ${call.tool}`);
}
