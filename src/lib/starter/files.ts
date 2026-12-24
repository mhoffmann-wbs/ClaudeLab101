// The starter repo's files as text, for a virtual tree (sim/vfs.ts) of the Night Train repo. Bundled
// at build time by Vite, so it works in the browser; plain Node can't import this file.

import { makeVfs } from '#lib/sim/vfs.ts';

// Vite 8 builds with rolldown, whose import.meta.glob skips dot-files and dot-folders (dev and vitest
// don't). So the glob covers the rest, and every dot-file is imported by name. starter.test.ts checks
// that `dotFiles` lists every dot-file on disk.
// The booking logs (logs/, about 1 MB) stay out of the bundle: no lesson shows their text.
const raw = import.meta.glob(['/starter/sleeper/**/*', '!/starter/sleeper/logs/**'], {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

import claudeAgentsFareReviewer from '/starter/sleeper/.claude/agents/fare-reviewer.md?raw';
import claudeHooksNoPush from '/starter/sleeper/.claude/hooks/no-push.ts?raw';
import claudeHooksReply from '/starter/sleeper/.claude/hooks/reply.ts?raw';
import claudeHooksRunTests from '/starter/sleeper/.claude/hooks/run-tests.ts?raw';
import claudeHooksProtectLegacy from '/starter/sleeper/.claude/hooks/protect-legacy.ts?raw';
import claudeOutputStylesTimetable from '/starter/sleeper/.claude/output-styles/timetable.md?raw';
import claudeSkillsQuote from '/starter/sleeper/.claude/skills/quote/SKILL.md?raw';
import claudeRulesFares from '/starter/sleeper/.claude/rules/fares.md?raw';
import claudeRulesTesting from '/starter/sleeper/.claude/rules/testing.md?raw';
import env from '/starter/sleeper/.env?raw';
import envExample from '/starter/sleeper/.env.example?raw';
import githubCi from '/starter/sleeper/.github/workflows/ci.yml?raw';
import gitignore from '/starter/sleeper/.gitignore?raw';
import pluginsMarketplace from '/starter/sleeper/plugins/.claude-plugin/marketplace.json?raw';
import pluginsCabinTools from '/starter/sleeper/plugins/cabin-tools/.claude-plugin/plugin.json?raw';
import agencyEnv from '/starter/sleeper/tools/agency-export/.env?raw';

/** The dot-files and the files in dot-folders, by path inside the repo. */
export const dotFiles: Record<string, string> = {
	'.claude/agents/fare-reviewer.md': claudeAgentsFareReviewer,
	'.claude/hooks/no-push.ts': claudeHooksNoPush,
	'.claude/hooks/protect-legacy.ts': claudeHooksProtectLegacy,
	'.claude/hooks/reply.ts': claudeHooksReply,
	'.claude/hooks/run-tests.ts': claudeHooksRunTests,
	'.claude/output-styles/timetable.md': claudeOutputStylesTimetable,
	'.claude/rules/fares.md': claudeRulesFares,
	'.claude/rules/testing.md': claudeRulesTesting,
	'.claude/skills/quote/SKILL.md': claudeSkillsQuote,
	'.env': env,
	'.env.example': envExample,
	'.github/workflows/ci.yml': githubCi,
	'.gitignore': gitignore,
	'plugins/.claude-plugin/marketplace.json': pluginsMarketplace,
	'plugins/cabin-tools/.claude-plugin/plugin.json': pluginsCabinTools,
	'tools/agency-export/.env': agencyEnv
};

/** Path inside the repo (e.g. `src/fares.ts`) → text. */
export const starterFiles: Record<string, string> = {
	...Object.fromEntries(
		Object.entries(raw).map(([path, text]) => [path.replace('/starter/sleeper/', ''), text])
	),
	...dotFiles
};

/** The starter repo as a virtual tree rooted at `root`. */
export function starterVfs(root = '/home/you/sleeper') {
	return makeVfs(root, starterFiles);
}
