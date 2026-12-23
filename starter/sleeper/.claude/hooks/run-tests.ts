// Runs tests from a hook and tells Claude when they fail.
// - PostToolUse after Edit/Write: runs the test file for the edited module (src/x.ts → test/x.test.ts,
//   or the test file itself).
// - Stop: runs the fares and booking tests before Claude ends its turn. When Claude is already
//   continuing because of this hook (`stop_hook_active`), it lets Claude stop, so it can't loop.
// A failing run exits 2 with the end of the test output on stderr: exit 2 is what Claude sees after a
// tool already ran, and what keeps Claude working on Stop. A plain `node --test` exits 1 on failure,
// which Claude Code treats as a non-blocking error (https://code.claude.com/docs/en/hooks#exit-code-output).

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, relative } from 'node:path';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const event = JSON.parse(input) as {
	hook_event_name?: string;
	stop_hook_active?: boolean;
	tool_input?: { file_path?: string };
};
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

function testsFor(): string[] {
	if (event.hook_event_name === 'Stop')
		return event.stop_hook_active ? [] : ['test/fares.test.ts', 'test/booking.test.ts'];
	const file = relative(root, event.tool_input?.file_path ?? '').replaceAll('\\', '/');
	if (/^test\/.+\.test\.ts$/.test(file)) return [file];
	if (/^src\/[^/]+\.ts$/.test(file)) {
		const test = `test/${basename(file, '.ts')}.test.ts`;
		return existsSync(`${root}/${test}`) ? [test] : [];
	}
	return [];
}

const files = testsFor();
if (files.length) {
	const run = spawnSync(process.execPath, ['--test', ...files], { cwd: root, encoding: 'utf8' });
	if (run.status !== 0) {
		const tail = (run.stdout + run.stderr).trim().split('\n').slice(-25).join('\n');
		process.stderr.write(`Tests failed (${files.join(', ')}):\n${tail}\n`);
		process.exit(2);
	}
}
