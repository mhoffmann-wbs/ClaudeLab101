// PreToolUse hook: refuses edits under src/legacy/. Other systems load the legacy tariff, so it
// stays as it is. Claude Code sends the call as JSON on stdin; exit code 2 blocks the call and
// stderr goes to Claude as the reason (https://code.claude.com/docs/en/hooks#exit-code-2).

let input = '';
for await (const chunk of process.stdin) input += chunk;

const call = JSON.parse(input) as { tool_input?: { file_path?: string } };
const path = (call.tool_input?.file_path ?? '').replaceAll('\\', '/');

if (path.includes('/src/legacy/') || path.startsWith('src/legacy/')) {
	process.stderr.write(
		"src/legacy/ is the old booking system's tariff: other systems load it. Don't edit it.\n"
	);
	process.exit(2);
}
