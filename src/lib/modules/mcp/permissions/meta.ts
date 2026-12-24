import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: { en: 'Permission rules for MCP tools', de: 'Berechtigungsregeln für MCP-Tools' },
	summary: {
		en: 'mcp__server__tool in allow, ask and deny: a whole server, one tool, a parameter, and the tool no rule approves.',
		de: 'mcp__server__tool in allow, ask und deny: ein ganzer Server, ein Tool, ein Parameter und das Tool, das keine Regel freigibt.'
	},
	docs: [
		{ page: 'permissions', anchor: 'mcp' },
		{ page: 'permissions', anchor: 'tool-name-wildcards' },
		{ page: 'permissions', anchor: 'match-a-parameter-on-an-mcp-tool' },
		{ page: 'mcp', anchor: 'require-approval-for-a-specific-tool' },
		{ page: 'cli-reference', anchor: 'cli-flags' }
	],
	related: ['mcp/servers', 'permissions/allow-deny']
} satisfies ModuleMetaInput;
