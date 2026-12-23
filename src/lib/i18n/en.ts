export default {
	'site.title': 'ClaudeLab101',
	'site.tagline': 'Claude Code you can see and try',
	'site.intro':
		'See what Claude Code decides and why: which rule allows a command, which CLAUDE.md is loaded, which hook fires. Then try it yourself in the Night Train repo. Every page links to the official Claude Code documentation.',
	'nav.home': 'Home',
	'nav.menu': 'Menu',
	'nav.chapters': 'Chapters',
	'nav.language': 'Language',
	'nav.prev': 'Previous',
	'nav.next': 'Next',
	'nav.showModules': 'Modules in {chapter}',
	'nav.practice': 'Practice',
	'nav.lab': 'Config Lab',
	'nav.explorer': 'Session Explorer',
	'nav.missions': 'Missions',
	'theme.toggle': 'Switch colour theme',
	'chapter.label': 'Chapter {n}',
	'chapter.modules': 'Modules',
	'chapter.comingSoon': 'Coming soon',
	'chapter.count': '{n} modules',
	'chapter.countOne': '1 module',
	'module.tryThis': 'Try this',
	'module.content': 'Interactive explanation',
	'module.related': 'Related modules',
	'module.docs': 'Claude Code documentation',
	'docs.note': 'The official docs for the latest Claude Code release.',
	'notFound.title': 'Page not found',
	'notFound.back': 'Back to the start page',
	'home.lab':
		'Build a .claude setup for the Night Train repo, then throw tool calls at it and see what decides.',
	'home.explorer':
		'Step through a whole session: prompts, tool calls, permission checks, hooks and the context window.',
	'home.missions': 'Small jobs on the Night Train repo, checked by the simulators.',
	'placeholder.soon': 'This part is being built. Until then, the chapters have the pieces.',
	'terminal.heading': 'In your terminal',
	'terminal.setup':
		'Works in the Night Train starter repo. Open a terminal in its folder and start Claude Code with',
	'terminal.download': 'Download the starter repo',
	'terminal.expect': 'What you should see',
	'terminal.instead': 'If you see something else',
	'terminal.copy': 'Copy',
	'terminal.copied': 'Copied!',
	'perm.allow': 'runs',
	'perm.ask': 'asks you',
	'perm.deny': 'refused',
	'perm.reason.denyRule': 'The deny rule {rule} matches. Deny rules win in every mode.',
	'perm.reason.askRule': 'The ask rule {rule} matches, so Claude Code asks you first.',
	'perm.reason.askRuleDontAsk':
		'The ask rule {rule} matches. In dontAsk mode there is nobody to ask, so the call is refused.',
	'perm.reason.readDenyBlocksEdit':
		'The Read deny rule {rule} matches. A Read deny rule also blocks writing the same file.',
	'perm.reason.protectedPath':
		'{path} is a protected path. Writes there always ask in this mode; allow rules don’t change that.',
	'perm.reason.protectedPathDontAsk': '{path} is a protected path. dontAsk refuses writes there.',
	'perm.reason.protectedPathBypass':
		'{path} is a protected path, but bypassPermissions skips that prompt too.',
	'perm.reason.allowRule': 'The allow rule {rule} matches, and no deny or ask rule does.',
	'perm.reason.readOnly':
		'Needs no approval: a read-only command or a file read in the working directory.',
	'perm.reason.acceptEdits':
		'acceptEdits mode approves file edits and filesystem commands in the working directory.',
	'perm.reason.bypass': 'bypassPermissions approves everything no deny or ask rule stops.',
	'perm.reason.prompt': 'No rule allows it, so Claude Code asks you.',
	'perm.reason.dontAsk': 'No rule allows it. In dontAsk mode that means refused.',
	'perm.reason.noApproval':
		'Starting a subagent needs no approval; its own tool calls are checked as they run.',
	'perm.reason.planEdit':
		'Plan mode: an edit waits for you (or for the approved plan), whatever the allow rules say.',
	'perm.reason.criticalPath':
		'This rm targets a critical path. No allow rule or mode approves it, so Claude Code asks you.',
	'perm.reason.criticalPathDontAsk': 'This rm targets a critical path. dontAsk refuses it.',
	'perm.reason.userInteraction':
		'AskUserQuestion needs your answer, so no mode or allow rule skips it.',
	'perm.reason.userInteractionDontAsk':
		'AskUserQuestion needs your answer. In dontAsk mode there is nobody to answer, so it is refused.',
	'perm.reason.outsideBlocked':
		'{path} is outside the working directories, and a block-outside setting makes the file tools refuse it.',
	'perm.reason.redirectTarget':
		'The command is allowed, but the file it writes (or reads) needs its own approval.',
	'perm.reason.redirectDenied':
		'The file this command writes or reads matches the deny rule {rule}.',
	'perm.part': 'Part {n}',
	'perm.partNeeds': 'needs approval',
	'perm.partByRule': 'allowed by {rule}',
	'perm.partReadOnly': 'read-only',
	'perm.partAcceptEdits': 'acceptEdits',
	'perm.unparseable':
		'The command ends in && or || with nothing after it, so it can’t be split and no allow rule applies.',
	'settings.level.managed': 'Managed',
	'settings.level.cli': 'Command line',
	'settings.level.local': 'Project local',
	'settings.level.project': 'Shared project',
	'settings.level.user': 'User',
	'settings.ignored.brokenFile': 'not valid JSON, so nothing in this file applies',
	'settings.ignored.invalidRule': 'not a valid rule: skipped, the rest of the file applies',
	'settings.ignored.notFromProject': 'project and local settings can’t set this value',
	'settings.ignored.waitsForTrust': 'waits until you trust the folder',
	'settings.ignored.managedRulesOnly': 'managed settings allow only their own rules',
	'lab.step.hookBlock': 'PreToolUse hooks that block',
	'lab.step.deny': 'Deny rules',
	'lab.step.ask': 'Ask rules',
	'lab.step.never': 'What no mode approves',
	'lab.step.protected': 'Protected paths',
	'lab.step.hookAnswer': 'A hook’s ask or allow',
	'lab.step.modeFirst': 'The mode, before allow rules',
	'lab.step.allow': 'Allow rules, read-only, acceptEdits',
	'lab.step.fallback': 'Nothing approves it: the mode decides',
	'lab.reason.hookDeny': 'A PreToolUse hook blocks the call before any rule is checked.',
	'lab.reason.hookAsk':
		'A PreToolUse hook answers ask, so Claude Code asks you (dontAsk refuses instead).',
	'lab.reason.hookAllow':
		'A PreToolUse hook answers allow, and no deny or ask rule holds the call back.',
	'lab.hookSkip.matcher': 'its matcher doesn’t match {tool}',
	'lab.hookSkip.if': 'its if rule doesn’t match this call',
	'lab.hookSkip.ifOffToolEvent': 'if works only on tool events',
	'lab.hookSkip.disabled': 'disableAllHooks is on',
	'lab.hookSkip.managedOnly': 'only managed hooks run (allowManagedHooksOnly)',
	'lab.memorySkip.excluded': 'excluded by claudeMdExcludes',
	'lab.memorySkip.agentsShadowed': 'a CLAUDE.md counts, so AGENTS.md doesn’t load',
	'lab.memorySkip.importTooDeep': 'more than four import hops',
	'lab.memorySkip.importMissing': 'the imported file doesn’t exist',
	'lab.memorySkip.externalImport': 'outside the working directory and not approved',
	'module.explorer': 'Step through it in the Session Explorer →',
	'module.explorerPreset':
		'Opens on the preset “{preset}”: a whole Night Train session, step by step, with what decides each step.',
	'module.explorerReference':
		'Opens on the reference setup: a whole Night Train session, step by step, with what decides each step.',
	'module.lab': 'Try it in the Config Lab →',
	'module.labPreset':
		'Opens on the preset “{preset}”: fire Night Train calls at it and see what decides them.',
	'module.labReference':
		'Opens on the reference setup: fire Night Train calls at it and see what decides them.'
};
