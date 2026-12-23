// Cabin classes and how many people sleep (or sit) in one cabin.

export type CabinClass = 'seat' | 'couchette' | 'sleeper';

export const CABIN_CLASSES: readonly CabinClass[] = ['seat', 'couchette', 'sleeper'];

/** Places per cabin: a seat compartment has six seats, a couchette six bunks, a sleeper two beds. */
export const PLACES: Record<CabinClass, number> = { seat: 6, couchette: 6, sleeper: 2 };

/** A car of the train: all its cabins have the same class. */
export interface Car {
	number: number;
	cls: CabinClass;
	cabins: number;
}

/** The standard consist of every route. */
export const CARS: readonly Car[] = [
	{ number: 1, cls: 'seat', cabins: 10 },
	{ number: 2, cls: 'couchette', cabins: 10 },
	{ number: 3, cls: 'couchette', cabins: 10 },
	{ number: 4, cls: 'sleeper', cabins: 12 },
	{ number: 5, cls: 'sleeper', cabins: 12 }
];

export function isCabinClass(value: string): value is CabinClass {
	return (CABIN_CLASSES as readonly string[]).includes(value);
}
