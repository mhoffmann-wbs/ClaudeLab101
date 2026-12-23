// The line's night routes. Times are local; every train arrives the next morning.

export interface Route {
	id: string;
	from: string;
	to: string;
	departs: string;
	arrives: string;
	distanceKm: number;
}

export const ROUTES: readonly Route[] = [
	{
		id: 'NT401',
		from: 'Hamburg',
		to: 'Vienna',
		departs: '20:14',
		arrives: '09:32',
		distanceKm: 1160
	},
	{
		id: 'NT415',
		from: 'Brussels',
		to: 'Prague',
		departs: '19:05',
		arrives: '08:47',
		distanceKm: 1010
	},
	{ id: 'NT432', from: 'Zurich', to: 'Rome', departs: '21:40', arrives: '09:15', distanceKm: 940 }
];

export function findRoute(id: string): Route {
	const route = ROUTES.find((r) => r.id === id);
	if (!route) throw new Error(`Unknown route ${id}`);
	return route;
}
