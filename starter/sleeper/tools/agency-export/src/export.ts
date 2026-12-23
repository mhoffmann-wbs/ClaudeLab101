// The agency export: bookings as CSV lines, one per booking, prices in euros.

import type { Booking } from '../../../src/booking.ts';

export const HEADER = 'code,route,date,class,places,total_eur';

export function toCsv(bookings: Booking[]): string {
	const lines = bookings.map((b) =>
		[
			b.code,
			b.routeId,
			b.travelDate,
			b.cls,
			b.places.join(' '),
			(b.totalCents / 100).toFixed(2)
		].join(',')
	);
	return [HEADER, ...lines].join('\n') + '\n';
}
