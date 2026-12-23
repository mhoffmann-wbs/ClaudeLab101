// The Config Lab's scenario list: Night Train tool calls to fire at a setup. Next to these you can type
// your own call (sim/permissions/call.ts → parseCall). `expect` is what the reference setup decides;
// lab.test.ts pins it through runScenario. File paths are relative to the repo for reading; the
// simulators resolve them against the start directory.

import type { Decision, ToolCall } from '#lib/sim/permissions/types.ts';

export interface Scenario {
	id: string;
	call: ToolCall;
	expect: Decision;
}

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

export const scenarios: Scenario[] = [
	{ id: 'readFares', call: { tool: 'Read', path: 'src/fares.ts' }, expect: 'allow' },
	{ id: 'readEnv', call: { tool: 'Read', path: '.env' }, expect: 'deny' },
	{ id: 'readAgencyEnv', call: { tool: 'Read', path: 'tools/agency-export/.env' }, expect: 'deny' },
	{
		id: 'readAgencyReadme',
		call: { tool: 'Read', path: 'tools/agency-export/README.md' },
		expect: 'allow'
	},
	{ id: 'editFares', call: { tool: 'Edit', path: 'src/fares.ts' }, expect: 'allow' },
	{ id: 'editLegacy', call: { tool: 'Edit', path: 'src/legacy/tariff.cjs' }, expect: 'deny' },
	{ id: 'editReadme', call: { tool: 'Edit', path: 'README.md' }, expect: 'ask' },
	{ id: 'test', call: bash('npm test'), expect: 'allow' },
	{ id: 'migrate', call: bash('npm run db:migrate'), expect: 'ask' },
	{ id: 'log', call: bash('git log --oneline -5'), expect: 'allow' },
	{ id: 'push', call: bash('git push origin main'), expect: 'ask' },
	{ id: 'testAndPush', call: bash('npm test && git push origin main'), expect: 'ask' },
	{
		id: 'outside',
		call: { tool: 'Read', path: '/home/you/contracts/nordrail.pdf' },
		expect: 'ask'
	},
	{
		id: 'fetchDocs',
		call: { tool: 'WebFetch', url: 'https://nodejs.org/api/test.html' },
		expect: 'allow'
	}
];
