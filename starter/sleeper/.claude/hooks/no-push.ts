// PreToolUse hook: refuses git push, so pushing stays your decision. Claude Code sends the call as
// JSON on stdin; exit code 2 blocks the call and stderr goes to Claude as the reason
// (https://code.claude.com/docs/en/hooks#exit-code-2).

let input = '';
for await (const chunk of process.stdin) input += chunk;

const call = JSON.parse(input) as { tool_input?: { command?: string } };
const command = call.tool_input?.command ?? '';

if (/\bgit\s+push\b/.test(command)) {
	process.stderr.write('Pushing is up to you: tell the user the branch is ready instead.\n');
	process.exit(2);
}
