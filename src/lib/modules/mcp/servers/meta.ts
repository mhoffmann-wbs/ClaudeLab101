import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Which MCP servers load', de: 'Welche MCP-Server laden' },
	summary: {
		en: 'Local, project and user scope, the approval a .mcp.json server waits for, and the ${VAR} references in it.',
		de: 'Local-, Project- und User-Scope, die Freigabe, auf die ein Server aus .mcp.json wartet, und die ${VAR}-Verweise darin.'
	},
	docs: [
		{ page: 'mcp', anchor: 'mcp-installation-scopes' },
		{ page: 'mcp', anchor: 'scope-hierarchy-and-precedence' },
		{ page: 'mcp', anchor: 'project-scope' },
		{ page: 'mcp', anchor: 'project-server-approvals-and-workspace-trust' },
		{ page: 'mcp', anchor: 'environment-variable-expansion-in-mcp-json' },
		{ page: 'settings-reference', anchor: 'disabledmcpjsonservers' }
	],
	related: ['permissions/settings-files']
} satisfies ModuleMetaInput;
