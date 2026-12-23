import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Slash commands', de: 'Slash-Befehle' },
	summary: {
		en: 'What the / menu matches while you type, what Enter runs, and the commands you’ve met so far in one place.',
		de: 'Worauf das /-Menü beim Tippen passt, was Enter ausführt, und die Befehle, die du bisher kennst, an einem Ort.'
	},
	docs: [
		{ page: 'commands', anchor: 'commands-across-a-typical-workflow' },
		{ page: 'commands', anchor: 'all-commands' },
		{ page: 'commands', anchor: 'how-the-command-menu-matches-what-you-type' },
		{ page: 'skills', anchor: 'bundled-skills' }
	],
	related: ['first-session/resume', 'workflows/review']
} satisfies ModuleMetaInput;
