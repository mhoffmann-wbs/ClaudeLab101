// A two-prompt session in the sleeper repo for the review lesson, and the four ways to look at or
// undo its changes. File contents are version keys, enough for sim/session/checkpoints to tell
// versions apart. `expect` holds what the text claims; review.test.ts checks it through play.ts.
// Which calls Claude makes is up to the model; this is a plausible run.
//
// Docs: interactive-mode#review-changes-with-%2Fdiff (the turn views "come from Claude's file edits
// rather than from git, so a change Claude makes through a shell command appears only under
// Current"), code-review-local#choose-what-to-review (no target: the branch's commits plus "your
// uncommitted changes to tracked files"), checkpointing#limitations (sim/session/checkpoints.ts).

import type { Conversation } from '#lib/sim/session/checkpoints.ts';

export type Lens = 'turnView' | 'codeReview' | 'rewind' | 'gitRestore';
export const lenses: Lens[] = ['turnView', 'codeReview', 'rewind', 'gitRestore'];

/** How each lens shows itself in the session. */
export const lensCommand: Record<Lens, string> = {
	turnView: '/diff → T1, T2',
	codeReview: '/code-review',
	rewind: '/rewind → Restore code (prompt 1)',
	gitRestore: 'git restore .'
};

export const conversation: Conversation = {
	// HEAD: what git has. data/sleeper.db doesn't exist yet; src/cabinPick.ts is new.
	start: {
		'src/booking.ts': 'orig',
		'test/booking.test.ts': 'orig',
		'src/cabins.ts': 'orig',
		'src/seatmap.ts': 'orig'
	},
	turns: [
		{
			prompt: 'fix the split cabins in createBooking, test first',
			changes: [
				{ path: 'test/booking.test.ts', by: 'edit', content: 'coupleTest' },
				{ path: 'src/cabinPick.ts', by: 'edit', content: 'pick' },
				{ path: 'src/booking.ts', by: 'edit', content: 'usesPick' }
			]
		},
		{
			prompt: 'rename PLACES to BERTHS and set up the database',
			changes: [
				// sed -i 's/PLACES/BERTHS/g' src/cabins.ts src/seatmap.ts
				{ path: 'src/cabins.ts', by: 'bash', content: 'berths' },
				{ path: 'src/seatmap.ts', by: 'bash', content: 'berths' },
				// npm run db:migrate
				{ path: 'data/sleeper.db', by: 'bash', content: 'db' },
				// meanwhile, in your editor
				{ path: 'src/booking.ts', by: 'you', content: 'usesPickYours' }
			]
		}
	]
};

export interface Row {
	id: string;
	/** Index of the change in the conversation: turn, then position. */
	turn: number;
	at: number;
	label: { en: string; de: string };
	/** What the text claims per lens: the change shows up (or is undone) or not. */
	expect: Record<Lens, boolean>;
}

const L = (en: string, de: string) => ({ en, de });

export const rows: Row[] = [
	{
		id: 'test',
		turn: 0,
		at: 0,
		label: L(
			'Edit(test/booking.test.ts): the couple test',
			'Edit(test/booking.test.ts): der Paar-Test'
		),
		expect: { turnView: true, codeReview: true, rewind: true, gitRestore: true }
	},
	{
		id: 'newFile',
		turn: 0,
		at: 1,
		label: L('Write(src/cabinPick.ts): a new file', 'Write(src/cabinPick.ts): eine neue Datei'),
		expect: { turnView: true, codeReview: false, rewind: true, gitRestore: false }
	},
	{
		id: 'booking',
		turn: 0,
		at: 2,
		label: L('Edit(src/booking.ts): uses cabinPick', 'Edit(src/booking.ts): nutzt cabinPick'),
		expect: { turnView: true, codeReview: true, rewind: true, gitRestore: true }
	},
	{
		id: 'sedCabins',
		turn: 1,
		at: 0,
		label: L(
			'Bash(sed -i …): PLACES → BERTHS in src/cabins.ts',
			'Bash(sed -i …): PLACES → BERTHS in src/cabins.ts'
		),
		expect: { turnView: false, codeReview: true, rewind: false, gitRestore: true }
	},
	{
		id: 'sedSeatmap',
		turn: 1,
		at: 1,
		label: L(
			'Bash(sed -i …): PLACES → BERTHS in src/seatmap.ts',
			'Bash(sed -i …): PLACES → BERTHS in src/seatmap.ts'
		),
		expect: { turnView: false, codeReview: true, rewind: false, gitRestore: true }
	},
	{
		id: 'db',
		turn: 1,
		at: 2,
		label: L(
			'Bash(npm run db:migrate): data/sleeper.db',
			'Bash(npm run db:migrate): data/sleeper.db'
		),
		expect: { turnView: false, codeReview: false, rewind: false, gitRestore: false }
	},
	{
		id: 'yours',
		turn: 1,
		at: 3,
		label: L(
			'Your comment in src/booking.ts (in your editor)',
			'Dein Kommentar in src/booking.ts (im Editor)'
		),
		expect: { turnView: false, codeReview: true, rewind: true, gitRestore: true }
	}
];

/** The starter's .gitignore (checked against the file in review.test.ts). */
export const gitignore = ['node_modules/', 'data/', '.env'];

/** The terminal task. */
export const task = {
	prompt: 'Commit the fix for the split cabins. Say in the message what was wrong.'
};
