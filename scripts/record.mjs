// Records fixtures: runs a real `claude -p` per case in src/lib/sim/__fixtures__/cases.ts and saves
// what Claude Code let run and what it refused to src/lib/sim/__fixtures__/<case>.json. Fixtures are
// real data: never edit them by hand, re-record instead.
//
//   node scripts/record.mjs                 # all cases
//   node scripts/record.mjs bash-deny-rule  # some cases
//   node scripts/record.mjs --dry-run       # print what would run, call nothing
//
// Needs a logged-in `claude` (v2.1.259+ for --permission-prompts) and costs tokens: not run in CI.
// Each run happens in a temp copy of starter/sleeper/ with the case's settings as the project
// settings and `--setting-sources project`, so your own user settings and CLAUDE.md don't leak in.
// Flags: https://code.claude.com/docs/en/cli-reference, output: https://code.claude.com/docs/en/headless

import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { cases, promptFor } from '../src/lib/sim/__fixtures__/cases.ts';

const root = resolve(import.meta.dirname, '..');
const starter = join(root, 'starter', 'sleeper');
const outDir = join(root, 'src', 'lib', 'sim', '__fixtures__');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const only = args.filter((a) => !a.startsWith('--'));
const selected = only.length ? cases.filter((c) => only.includes(c.id)) : cases;
if (only.length && selected.length !== only.length) {
	console.error(`Unknown case. Cases: ${cases.map((c) => c.id).join(', ')}`);
	process.exit(1);
}

const version = dryRun
	? '(dry run)'
	: execFileSync('claude', ['--version'], { encoding: 'utf8' }).split(' ')[0].trim();

function claudeArgs(c) {
	return [
		'-p',
		promptFor(c.call),
		'--output-format',
		'stream-json',
		'--verbose',
		'--setting-sources',
		'project',
		'--permission-mode',
		c.mode,
		'--permission-prompts',
		'none',
		'--model',
		'haiku',
		'--max-turns',
		'4'
	];
}

/** The tool calls of a stream-json run, with whether each ran or was refused. */
function extract(lines, repo) {
	const events = lines.filter(Boolean).map((l) => JSON.parse(l));
	const rel = (p) => (typeof p === 'string' && p.startsWith(repo) ? relative(repo, p) : p);
	const calls = [];
	for (const e of events) {
		if (e.type !== 'assistant') continue;
		for (const block of e.message?.content ?? []) {
			if (block.type !== 'tool_use') continue;
			const input = { ...block.input };
			if ('file_path' in input) input.file_path = rel(input.file_path);
			calls.push({ id: block.id, tool: block.name, input });
		}
	}
	const result = events.findLast((e) => e.type === 'result') ?? {};
	const denied = new Set((result.permission_denials ?? []).map((d) => d.tool_use_id));
	return {
		toolCalls: calls.map(({ id, ...call }) => ({ ...call, ran: !denied.has(id) })),
		permissionDenials: (result.permission_denials ?? []).map((d) => ({
			tool: d.tool_name,
			input: Object.fromEntries(
				Object.entries(d.tool_input ?? {}).map(([k, v]) => [k, k === 'file_path' ? rel(v) : v])
			)
		})),
		deniedMessages: events
			.filter((e) => e.type === 'system' && e.subtype === 'permission_denied')
			.map((e) => (e.message ?? e.reason ?? '').toString().replaceAll(repo, '.')),
		costUsd: result.total_cost_usd
	};
}

let total = 0;
for (const c of selected) {
	const args = claudeArgs(c);
	if (dryRun) {
		console.log(
			`${c.id}  (mode ${c.mode})\n  claude ${args.map((a) => JSON.stringify(a)).join(' ')}`
		);
		continue;
	}
	const tmp = mkdtempSync(join(tmpdir(), 'sleeper-rec-'));
	try {
		const repo = join(realpathSync(tmp), 'sleeper');
		cpSync(starter, repo, {
			recursive: true,
			filter: (s) => !/[/\\](node_modules|data)([/\\]|$)/.test(s.slice(starter.length))
		});
		mkdirSync(join(repo, '.claude'));
		writeFileSync(join(repo, '.claude', 'settings.json'), JSON.stringify(c.settings, null, '\t'));
		const run = spawnSync('claude', args, { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20 });
		if (run.status !== 0 && !run.stdout) throw new Error(`${c.id}: claude failed\n${run.stderr}`);
		const rec = extract(run.stdout.split('\n'), repo);
		total += rec.costUsd ?? 0;
		const fixture = {
			case: c.id,
			ccVersion: version,
			recordedAt: new Date().toISOString().slice(0, 10),
			settings: c.settings,
			mode: c.mode,
			call: c.call,
			toolCalls: rec.toolCalls,
			permissionDenials: rec.permissionDenials,
			deniedMessages: rec.deniedMessages
		};
		writeFileSync(join(outDir, `${c.id}.json`), JSON.stringify(fixture, null, '\t') + '\n');
		const verdict = rec.toolCalls.map((t) => `${t.tool}:${t.ran ? 'ran' : 'refused'}`).join(' ');
		console.log(`${c.id}: ${verdict || 'no tool call'}`);
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
}
if (!dryRun) console.log(`claude ${version}, about $${total.toFixed(3)}`);
