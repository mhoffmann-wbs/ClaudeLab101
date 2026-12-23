// node scripts/quote.ts <route> <class> [passengers] [YYYY-MM-DD]: prints a fare quote.
// node scripts/quote.ts --routes: lists the routes.

import type { CabinClass } from '../src/cabins.ts';
import { formatEuros, quote } from '../src/fares.ts';
import { ROUTES } from '../src/routes.ts';

const [route, cls, passengers = '1', date] = process.argv.slice(2);

if (route === '--routes') {
	for (const r of ROUTES)
		console.log(`${r.id}  ${r.from} → ${r.to}, ${r.departs}–${r.arrives}, ${r.distanceKm} km`);
	process.exit(0);
}
if (!route || !cls) {
	console.error('Usage: node scripts/quote.ts <route> <class> [passengers] [YYYY-MM-DD]');
	process.exit(2);
}
try {
	const q = quote(route, cls as CabinClass, Number(passengers), date ? new Date(date) : new Date());
	console.log(
		`${q.routeId}, ${q.cls}, ${q.passengers} passenger(s): ${formatEuros(q.totalCents)}` +
			` (fare ${formatEuros(q.baseCents)}, surcharge ${formatEuros(q.surchargeCents)})`
	);
} catch (e) {
	console.error((e as Error).message);
	process.exit(1);
}
