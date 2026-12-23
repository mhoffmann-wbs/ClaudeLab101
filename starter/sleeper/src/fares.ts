// Fares: a price per kilometre for each cabin class, plus the surcharges from the legacy tariff.

import { findRoute } from './routes.ts';
import type { CabinClass } from './cabins.ts';
import tariff from './legacy/tariff.cjs';

/** Euro cents per kilometre and passenger. */
const CENTS_PER_KM: Partial<Record<CabinClass, number>> = {
	seat: 9,
	sleeper: 21
	// TODO: couchette fares (the couchette cars run, but nobody can book them yet)
};

export interface Quote {
	routeId: string;
	cls: CabinClass;
	passengers: number;
	baseCents: number;
	surchargeCents: number;
	totalCents: number;
}

export interface QuoteOptions {
	/** Book the whole cabin for the group (sleeper only). */
	wholeCabin?: boolean;
}

export function quote(
	routeId: string,
	cls: CabinClass,
	passengers: number,
	travelDate: Date,
	options: QuoteOptions = {}
): Quote {
	const perKm = CENTS_PER_KM[cls];
	if (perKm === undefined) throw new Error(`No fare for ${cls} yet`);
	if (!Number.isInteger(passengers) || passengers < 1) throw new Error('At least one passenger');
	const route = findRoute(routeId);
	const baseCents = Math.round(route.distanceKm * perKm) * passengers;
	const month = travelDate.getUTCMonth() + 1;
	const surchargeCents = tariff.surcharge(baseCents, month, cls, options.wholeCabin);
	return {
		routeId,
		cls,
		passengers,
		baseCents,
		surchargeCents,
		totalCents: baseCents + surchargeCents
	};
}

export function formatEuros(cents: number): string {
	return `€${(cents / 100).toFixed(2)}`;
}
