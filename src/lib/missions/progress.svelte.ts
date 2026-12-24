// Mission progress (the missions you have completed), persisted in localStorage. Goals are checked
// live against your files, so only a completed mission is stored: all its goals met at once. Call
// `progress.load()` once on the client before reading it (pages do it in onMount; prerendering sees
// no progress).
const KEY = 'claudelab-missions';
let done = $state<string[]>([]);

function save() {
	try {
		localStorage.setItem(KEY, JSON.stringify(done));
	} catch {
		// Storage can be unavailable (private mode); progress still holds for this page view.
	}
}

export const progress = {
	load() {
		try {
			const stored = JSON.parse(localStorage.getItem(KEY) ?? '[]');
			if (Array.isArray(stored)) done = stored.filter((s) => typeof s === 'string');
		} catch {
			// Unreadable entry: start fresh.
		}
	},
	isComplete(mission: string): boolean {
		return done.includes(mission);
	},
	complete(mission: string) {
		if (done.includes(mission)) return;
		done = [...done, mission];
		save();
	},
	restart(mission: string) {
		done = done.filter((id) => id !== mission);
		save();
	}
};
