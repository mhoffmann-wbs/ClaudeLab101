// A three-prompt session in the sleeper repo for the rewind lesson. File contents are version keys
// (labelled per language in `versions`), enough for sim/session/checkpoints to tell versions apart.
// `expect` holds what the text claims a "Restore code" to each checkpoint does per file;
// resume.test.ts checks it. Which calls Claude makes is up to the model; this is a plausible run.

import type { Conversation, Verdict } from '#lib/sim/session/checkpoints.ts';

export const versions: Record<string, { en: string; de: string }> = {
	orig: { en: 'as in the repo', de: 'wie im Repo' },
	places: { en: '+ placesInCar()', de: '+ placesInCar()' },
	placesTest: { en: '+ a test for placesInCar()', de: '+ ein Test für placesInCar()' },
	berths: { en: '+ placesInCar(), PLACES → BERTHS', de: '+ placesInCar(), PLACES → BERTHS' },
	berthsOnly: { en: 'PLACES → BERTHS', de: 'PLACES → BERTHS' },
	berthsYours: {
		en: '+ placesInCar(), PLACES → BERTHS, your comment',
		de: '+ placesInCar(), PLACES → BERTHS, dein Kommentar'
	},
	db: { en: 'routes and bookings tables', de: 'Tabellen routes und bookings' },
	faresYours: { en: 'your fix', de: 'deine Korrektur' }
};

export const conversation: Conversation = {
	start: {
		'src/cabins.ts': 'orig',
		'src/seatmap.ts': 'orig',
		'test/seatmap.test.ts': 'orig',
		'src/fares.ts': 'orig'
	},
	turns: [
		{
			prompt: 'add a placesInCar() function to src/cabins.ts and test it',
			changes: [
				{ path: 'src/cabins.ts', by: 'edit', content: 'places' },
				{ path: 'test/seatmap.test.ts', by: 'edit', content: 'placesTest' }
			]
		},
		{
			prompt: 'rename PLACES to BERTHS everywhere',
			changes: [
				// sed -i 's/PLACES/BERTHS/g' src/cabins.ts src/seatmap.ts
				{ path: 'src/cabins.ts', by: 'bash', content: 'berths' },
				{ path: 'src/seatmap.ts', by: 'bash', content: 'berthsOnly' }
			]
		},
		{
			prompt: 'set up the database and run the tests',
			changes: [
				// npm run db:migrate
				{ path: 'data/sleeper.db', by: 'bash', content: 'db' },
				// meanwhile, in your editor
				{ path: 'src/cabins.ts', by: 'you', content: 'berthsYours' },
				{ path: 'src/fares.ts', by: 'you', content: 'faresYours' }
			]
		}
	]
};

/** The Bash commands behind the Bash changes, per turn and path, as the transcript shows them. */
export const commands: Record<string, string> = {
	'1:src/cabins.ts': "sed -i 's/PLACES/BERTHS/g' src/cabins.ts src/seatmap.ts",
	'1:src/seatmap.ts': "sed -i 's/PLACES/BERTHS/g' src/cabins.ts src/seatmap.ts",
	'2:data/sleeper.db': 'npm run db:migrate'
};

/** What "Restore code" to the first checkpoint (before prompt 1) does, as the text says. */
export const expectFirst: Record<string, Verdict> = {
	'src/cabins.ts': 'restored',
	'test/seatmap.test.ts': 'restored',
	'src/seatmap.ts': 'untracked',
	'data/sleeper.db': 'untracked',
	'src/fares.ts': 'untracked'
};

/** The terminal task. */
export const task = {
	prompt: 'add a placesInCar() function to src/cabins.ts that counts the places in a car'
};

/** The launch line of a module with a settings file, for the "pass it again" claim. */
export const launchWithSettings = [
	'--permission-mode',
	'default',
	'--settings',
	'lab/allow-deny.json'
];
