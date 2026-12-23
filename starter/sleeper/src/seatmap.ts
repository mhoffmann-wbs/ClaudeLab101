// Seat maps: every place in a car, which ones are taken, and which one a passenger gets.
// A place id is `<car>-<cabin>-<place>`, e.g. `4-07-2` is car 4, cabin 7, the second bed.

import { PLACES } from './cabins.ts';
import type { Car } from './cabins.ts';

export type Level = 'seat' | 'lower' | 'middle' | 'upper';

export interface Place {
	id: string;
	cabin: number;
	level: Level;
	taken: boolean;
}

const LEVELS = {
	seat: ['seat', 'seat', 'seat', 'seat', 'seat', 'seat'],
	couchette: ['lower', 'middle', 'upper', 'lower', 'middle', 'upper'],
	sleeper: ['lower', 'upper']
} satisfies Record<Car['cls'], Level[]>;

export function placeId(car: number, cabin: number, place: number): string {
	return `${car}-${String(cabin).padStart(2, '0')}-${place}`;
}

export function buildSeatMap(car: Car, taken: ReadonlySet<string> = new Set()): Place[] {
	const places: Place[] = [];
	for (let cabin = 1; cabin <= car.cabins; cabin++) {
		for (let p = 1; p <= PLACES[car.cls]; p++) {
			const id = placeId(car.number, cabin, p);
			places.push({ id, cabin, level: LEVELS[car.cls][p - 1], taken: taken.has(id) });
		}
	}
	return places;
}

/** The first free place, on the preferred level if there is one free there. */
export function assignPlace(map: readonly Place[], prefer?: Level): Place | undefined {
	const free = map.filter((p) => !p.taken);
	return free.find((p) => p.level === prefer) ?? free[0];
}

/** One line per cabin: `07 [x][ ]` (x = taken). */
export function renderSeatMap(map: readonly Place[]): string {
	const lines = new Map<number, string>();
	for (const place of map) {
		const prefix = lines.get(place.cabin) ?? String(place.cabin).padStart(2, '0') + ' ';
		lines.set(place.cabin, prefix + (place.taken ? '[x]' : '[ ]'));
	}
	return [...lines.values()].join('\n');
}
