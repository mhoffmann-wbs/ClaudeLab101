// PreToolUse hook for the exit-codes module: answers every call the same way, as HOOK_REPLY says.
// Start Claude Code with e.g. `HOOK_REPLY=allow claude --settings lab/exit-codes.json`; hooks inherit
// its environment (https://code.claude.com/docs/en/hooks#exit-code-output).
//   allow / ask / deny: JSON with that permissionDecision, exit 0
//   block: a reason on stderr, exit 2
//   fail: an error on stderr, exit 1 (the call goes ahead)
//   anything else: no output, exit 0 (the permission rules decide)

for await (const _ of process.stdin); // read the call, unused

const reply = process.env.HOOK_REPLY ?? '';
const decide = (permissionDecision: string) =>
	console.log(
		JSON.stringify({
			hookSpecificOutput: {
				hookEventName: 'PreToolUse',
				permissionDecision,
				permissionDecisionReason: `HOOK_REPLY=${reply}`
			}
		})
	);

if (reply === 'allow' || reply === 'ask' || reply === 'deny') decide(reply);
else if (reply === 'block') {
	process.stderr.write('Not now: the release freeze runs until Friday.\n');
	process.exit(2);
} else if (reply === 'fail') {
	process.stderr.write('reply.ts: something broke\n');
	process.exit(1);
}
