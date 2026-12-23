// Session Explorer presets: the lab's reference setup with one change (or one different answer), and
// the step of the session whose outcome it changes. Where a Config Lab preset makes the same change,
// its setup is reused. explorer.test.ts pins every `expect` through runSession, and that the same
// step turns out differently with the reference setup.
//
// Docs behind each outcome: settings-reference#permissions-defaultmode (acceptEdits approves edits in
// the working directory), hooks#disable-or-remove-hooks, hooks#pretooluse-decision-control,
// permissions#add-a-comment-when-you-answer-a-permission-prompt (No without a comment stops the
// turn), model-config#set-the-auto-compact-window and context-window#what-survives-compaction.

import type { Localized } from '#lib/i18n/langs.ts';
import { presetById as labPreset } from '#lib/lab/presets.ts';
import { referenceSetup, type Setup } from '#lib/lab/setup.ts';
import type { HookedReason } from '#lib/sim/hooks/run.ts';
import type { Answer } from '#lib/sim/permissions/prompt.ts';
import type { ToolStatus } from '#lib/sim/session/run.ts';

export interface Preset {
	id: string;
	title: Localized;
	/** What to look at: names the step and the outcome `expect` pins. */
	notice: Localized;
	/** The step whose outcome the preset changes. */
	step: string;
	/**
	 * What happens at that step: a tool call's status and reason, `compactBefore` when an
	 * auto-compaction runs just before it, `notMade` when the turn stopped before it.
	 */
	expect: { status?: ToolStatus; reason?: HookedReason; compactBefore?: true; notMade?: true };
	/** Your answers to prompts, by step id (not listed: Yes). */
	answers: Record<string, Answer>;
	/** The Config Lab preset whose setup this is, if any. */
	lab?: string;
	setup(): Setup;
}

const fromLab = (id: string) => () => labPreset(id)!.setup();
const withSetup = (change: (s: Setup) => void) => () => {
	const s = referenceSetup();
	change(s);
	return s;
};

export const reference: Preset = {
	id: 'reference',
	title: { en: 'Reference setup', de: 'Referenz-Setup' },
	notice: {
		en: 'Step through all three prompts. Watch the hook stop the edit in src/legacy/, the prompt for the test file, and the path-scoped rule loading when Claude first reads src/fares.ts.',
		de: 'Geh alle drei Prompts durch. Achte darauf, wie der Hook die Änderung in src/legacy/ stoppt, auf die Abfrage für die Testdatei und darauf, wie die pfadbezogene Regel lädt, sobald Claude src/fares.ts zum ersten Mal liest.'
	},
	step: 'editTariff',
	expect: { status: 'denied', reason: 'hookDeny' },
	answers: {},
	setup: referenceSetup
};

export const presets: Preset[] = [
	{
		id: 'acceptEdits',
		title: { en: 'defaultMode: acceptEdits', de: 'defaultMode: acceptEdits' },
		notice: {
			en: 'Your local file starts the session in acceptEdits. At the edit of test/fares.test.ts no rule allows it, and the mode approves it instead of asking.',
			de: 'Deine lokale Datei startet die Sitzung in acceptEdits. Bei der Änderung an test/fares.test.ts erlaubt es keine Regel, und der Modus gibt es frei, statt zu fragen.'
		},
		step: 'editTest',
		expect: { status: 'ran', reason: 'acceptEdits' },
		answers: {},
		lab: 'acceptEdits',
		setup: fromLab('acceptEdits')
	},
	{
		id: 'disableAllHooks',
		title: { en: 'disableAllHooks', de: 'disableAllHooks' },
		notice: {
			en: 'Your local file turns all hooks off. Claude’s edit in src/legacy/ now runs: Edit(src/**) allows it, and nothing else stood in the way.',
			de: 'Deine lokale Datei schaltet alle Hooks ab. Claudes Änderung in src/legacy/ läuft jetzt: Edit(src/**) erlaubt sie, und sonst stand nichts im Weg.'
		},
		step: 'editTariff',
		expect: { status: 'ran', reason: 'allowRule' },
		answers: {},
		lab: 'disableAllHooks',
		setup: fromLab('disableAllHooks')
	},
	{
		id: 'hookBlocksPush',
		title: { en: 'A hook blocks git push', de: 'Ein Hook blockiert git push' },
		notice: {
			en: 'A second PreToolUse hook exits 2 on git push. In the second prompt the push is refused before you’re asked, and Claude tells you it didn’t push.',
			de: 'Ein zweiter PreToolUse-Hook endet bei git push mit Exit-Code 2. Im zweiten Prompt wird der Push abgelehnt, bevor du gefragt wirst, und Claude sagt dir, dass es nicht gepusht hat.'
		},
		step: 'push',
		expect: { status: 'denied', reason: 'hookDeny' },
		answers: {},
		lab: 'hookBlocksPush',
		setup: fromLab('hookBlocksPush')
	},
	{
		id: 'refuseTestEdit',
		title: { en: 'You answer No', de: 'Du antwortest mit Nein' },
		notice: {
			en: 'You answer No (without a comment) when Claude wants to edit test/fares.test.ts. The turn stops there: npm test is never run, and no Stop hook fires.',
			de: 'Du antwortest mit Nein (ohne Kommentar), als Claude test/fares.test.ts ändern will. Der Turn endet dort: npm test läuft nie, und kein Stop-Hook feuert.'
		},
		step: 'test',
		expect: { notMade: true },
		answers: { editTest: 'no' },
		setup: referenceSetup
	},
	{
		id: 'smallWindow',
		title: { en: 'autoCompactWindow: 150000', de: 'autoCompactWindow: 150000' },
		notice: {
			en: 'Your user file sets a 150K auto-compact window. The log search in the third prompt fills it: the context compacts before Claude reads src/fares.ts again, and the fares rule loads a second time.',
			de: 'Deine Benutzerdatei setzt ein Auto-Compact-Fenster von 150K. Die Log-Suche im dritten Prompt füllt es: der Kontext wird kompaktiert, bevor Claude src/fares.ts erneut liest, und die Tarif-Regel lädt ein zweites Mal.'
		},
		step: 'readFares2',
		expect: { compactBefore: true },
		answers: {},
		setup: withSetup((s) => {
			const user = JSON.parse(s.settings.user!);
			s.settings.user = JSON.stringify({ ...user, autoCompactWindow: 150_000 }, null, 2);
		})
	}
];

export const allPresets = [reference, ...presets];
export const presetById = (id: string | null | undefined) => allPresets.find((p) => p.id === id);
