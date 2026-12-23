// Bookings: a code, the places a group gets and what they pay.

import { CARS } from './cabins.ts';
import type { CabinClass } from './cabins.ts';
import { quote } from './fares.ts';
import { assignPlace, buildSeatMap } from './seatmap.ts';
import type { Level } from './seatmap.ts';

export interface BookingRequest {
	routeId: string;
	travelDate: Date;
	cls: CabinClass;
	passengers: number;
	prefer?: Level;
}

export interface Booking {
	code: string;
	routeId: string;
	travelDate: string;
	cls: CabinClass;
	places: string[];
	totalCents: number;
}

/** `NT401-1224-0007`: route, travel day (MMDD) and a running number. */
export function bookingCode(routeId: string, travelDate: Date, seq: number): string {
	const mm = String(travelDate.getUTCMonth() + 1).padStart(2, '0');
	const dd = String(travelDate.getUTCDate()).padStart(2, '0');
	return `${routeId}-${mm}${dd}-${String(seq).padStart(4, '0')}`;
}

/** Books places in the first car of the class that has room; `taken` holds the place ids already sold. */
export function createBooking(req: BookingRequest, taken: Set<string>, seq: number): Booking {
	const price = quote(req.routeId, req.cls, req.passengers, req.travelDate);
	for (const car of CARS.filter((c) => c.cls === req.cls)) {
		const map = buildSeatMap(car, taken);
		if (map.filter((p) => !p.taken).length < req.passengers) continue;
		const places: string[] = [];
		for (let i = 0; i < req.passengers; i++) {
			const place = assignPlace(map, req.prefer)!;
			place.taken = true;
			places.push(place.id);
		}
		for (const id of places) taken.add(id);
		return {
			code: bookingCode(req.routeId, req.travelDate, seq),
			routeId: req.routeId,
			travelDate: req.travelDate.toISOString().slice(0, 10),
			cls: req.cls,
			places,
			totalCents: price.totalCents
		};
	}
	throw new Error(`Sold out: ${req.cls} on ${req.routeId}`);
}
