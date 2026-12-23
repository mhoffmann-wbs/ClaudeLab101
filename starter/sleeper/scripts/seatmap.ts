// npm run seatmap -- <car>: prints an empty seat map of one car.

import { CARS } from '../src/cabins.ts';
import { buildSeatMap, renderSeatMap } from '../src/seatmap.ts';

const number = Number(process.argv[2] ?? 4);
const car = CARS.find((c) => c.number === number);
if (!car) {
	console.error(`No car ${process.argv[2]}; the train has cars 1–${CARS.length}.`);
	process.exit(1);
}
console.log(`Car ${car.number} (${car.cls})`);
console.log(renderSeatMap(buildSeatMap(car)));
