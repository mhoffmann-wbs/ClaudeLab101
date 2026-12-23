import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: { en: 'Rewind and resume', de: 'Zurückspulen und fortsetzen' },
	summary: {
		en: 'Undo Claude’s edits with /rewind, know what it can’t undo, and pick up a session with --continue.',
		de: 'Claudes Änderungen mit /rewind zurücknehmen, wissen, was es nicht rückgängig macht, und mit --continue weitermachen.'
	},
	docs: [
		{ page: 'checkpointing', anchor: 'rewind-and-summarize' },
		{ page: 'checkpointing', anchor: 'limitations' },
		{ page: 'sessions', anchor: 'resume-a-session' },
		{ page: 'sessions', anchor: 'manage-context-within-a-session' },
		{ page: 'sessions', anchor: 'flags-to-pass-again-when-you-resume' }
	],
	related: ['first-session/approve', 'memory/context']
} satisfies ModuleMetaInput;
