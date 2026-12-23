import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: { en: 'Models', de: 'Modelle' },
	summary: {
		en: 'Opus, Sonnet, Haiku and Fable: which model your session runs on, how big its window is, how hard it thinks, and when to use which.',
		de: 'Opus, Sonnet, Haiku und Fable: auf welchem Modell deine Sitzung läuft, wie groß sein Fenster ist, wie gründlich es nachdenkt und wann du welches nimmst.'
	},
	docs: [
		{ page: 'model-config', anchor: 'model-aliases' },
		{ page: 'model-config', anchor: 'setting-your-model' },
		{ page: 'model-config', anchor: 'default-model-setting' },
		{ page: 'model-config', anchor: 'extended-context' },
		{ page: 'model-config', anchor: 'adjust-effort-level' },
		{ page: 'model-config', anchor: 'choose-an-effort-level' }
	],
	related: ['memory/context', 'subagents/custom', 'workflows/plan-mode']
} satisfies ModuleMetaInput;
