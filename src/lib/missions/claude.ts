// Chapter 0 missions: how Claude works (models and effort).
// Docs behind the goals: model-config#setting-your-model (`--model` > the `model` setting > the
// account's default), #adjust-effort-level (`--effort` > settings > the model's default, medium on
// Opus and Sonnet 5.5+), settings-reference#effortlevel (a top-level `effortLevel` in the user file is
// ignored for 5.5 and newer models; project, local and managed files set it for every model) and
// #modelsettings (a per-model level).
import { referenceSetup } from '#lib/lab/setup.ts';
import type { Mission } from './types.ts';

/** Your user file: the reference one with an effortLevel you set long ago. */
const user = String.raw`{
  "spinnerTipsEnabled": false,
  "effortLevel": "high",
  "permissions": {
    "allow": ["Bash(git log *)"]
  }
}`;

const sonnetForSleeper: Mission = {
	id: 'claude-sonnet-for-sleeper',
	chapter: 'claude',
	title: { en: 'Sonnet for sleeper', de: 'Sonnet für sleeper' },
	story: {
		en: `The sleeper team wants its sessions on Sonnet by default: most of the work is small fixes, and Sonnet does them well for less. The fare logic is fiddly, though, so every session should think at effort \`high\`. Put both in the shared project file, \`.claude/settings.json\`, so everyone gets them.

One odd thing first: your own \`~/.claude/settings.json\` has said \`"effortLevel": "high"\` for months, and your sessions still run at \`medium\`. When someone starts \`claude --model opus\` for a hard migration, that session should run at \`high\` too.`,
		de: `Das sleeper-Team will seine Sitzungen standardmäßig auf Sonnet: Die meiste Arbeit sind kleine Fixes, und Sonnet erledigt sie gut und günstiger. Die Tariflogik ist allerdings knifflig, also soll jede Sitzung mit Effort \`high\` denken. Schreib beides in die geteilte Projektdatei \`.claude/settings.json\`, damit alle es bekommen.

Vorher eine Merkwürdigkeit: In deiner eigenen \`~/.claude/settings.json\` steht seit Monaten \`"effortLevel": "high"\`, und deine Sitzungen laufen trotzdem mit \`medium\`. Wenn jemand für eine schwierige Migration \`claude --model opus\` startet, soll auch diese Sitzung mit \`high\` laufen.`
	},
	start: () => {
		const s = referenceSetup();
		s.settings.user = user;
		return s;
	},
	open: 'settings:project',
	goals: [
		{
			id: 'model',
			label: {
				en: '`claude` runs Sonnet 5.6, set in `.claude/settings.json`',
				de: '`claude` läuft auf Sonnet 5.6, gesetzt in `.claude/settings.json`'
			},
			check: {
				kind: 'session',
				model: 'claude-sonnet-5-6',
				modelSource: 'project'
			}
		},
		{
			id: 'effort',
			label: { en: '`claude` runs at effort `high`', de: '`claude` läuft mit Effort `high`' },
			check: { kind: 'session', effort: 'high' }
		},
		{
			id: 'opus',
			label: {
				en: '`claude --model opus` runs Opus 5.6 at effort `high`',
				de: '`claude --model opus` läuft auf Opus 5.6 mit Effort `high`'
			},
			check: {
				kind: 'session',
				flags: { model: 'opus' },
				model: 'claude-opus-5-6',
				effort: 'high'
			}
		},
		{
			id: 'low',
			label: {
				en: '`claude --effort low` still runs at `low`',
				de: '`claude --effort low` läuft weiter mit `low`'
			},
			check: { kind: 'session', flags: { effort: 'low' }, effort: 'low' }
		}
	],
	hints: [
		{
			en: 'The `model` setting takes an alias such as `sonnet` or a full model ID. `--model` at launch still beats it for that one session.',
			de: 'Die Einstellung `model` nimmt einen Alias wie `sonnet` oder eine vollständige Modell-ID. `--model` beim Start schlägt sie für diese eine Sitzung trotzdem.'
		},
		{
			en: 'Claude Code ignores a top-level `effortLevel` in your user file for Opus 5.5, Sonnet 5.5 and newer models. In a project, local or managed file it applies to every model.',
			de: 'Claude Code ignoriert ein `effortLevel` auf oberster Ebene in deiner Benutzerdatei für Opus 5.5, Sonnet 5.5 und neuere Modelle. In einer Projekt-, lokalen oder verwalteten Datei gilt es für jedes Modell.'
		},
		{
			en: 'A `modelSettings` entry sets one model’s level only, so it wouldn’t reach the Opus session. Add `"model": "sonnet"` and `"effortLevel": "high"` at the top of the project file.',
			de: 'Ein Eintrag in `modelSettings` setzt nur den Level eines Modells, er erreicht die Opus-Sitzung also nicht. Füg `"model": "sonnet"` und `"effortLevel": "high"` oben in die Projektdatei ein.'
		}
	],
	solution: {
		'settings:project': referenceSetup().settings.project!.replace(
			'{\n  "permissions"',
			'{\n  "model": "sonnet",\n  "effortLevel": "high",\n  "permissions"'
		)
	},
	success: {
		en: 'Each session now starts on Sonnet 5.6 at `high`, and `--model` or `--effort` still change one session. Your user file’s `effortLevel` never counted for these models: to keep a personal level, save it per model with `/effort`, which writes `modelSettings`. An `ANTHROPIC_MODEL` exported in your shell would beat the project’s `model` too.',
		de: 'Jede Sitzung startet jetzt auf Sonnet 5.6 mit `high`, und `--model` oder `--effort` ändern weiterhin eine einzelne Sitzung. Das `effortLevel` in deiner Benutzerdatei hat für diese Modelle nie gezählt: Einen persönlichen Level speicherst du pro Modell mit `/effort`, das `modelSettings` schreibt. Ein in deiner Shell exportiertes `ANTHROPIC_MODEL` würde das `model` des Projekts ebenfalls schlagen.'
	}
};

export default [sonnetForSleeper];
