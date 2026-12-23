import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assignPlace, buildSeatMap, renderSeatMap } from '../src/seatmap.ts';

const sleeperCar = { number: 4, cls: 'sleeper', cabins: 12 } as const;
const couchetteCar = { number: 2, cls: 'couchette', cabins: 2 } as const;

test('a sleeper car has two beds per cabin', () => {
	const map = buildSeatMap(sleeperCar);
	assert.equal(map.length, 24);
	assert.deepEqual(
		map.slice(0, 2).map((p) => [p.id, p.level]),
		[
			['4-01-1', 'lower'],
			['4-01-2', 'upper']
		]
	);
});

test('assignPlace skips taken places and honours the preferred level', () => {
	assert.equal(assignPlace(buildSeatMap(sleeperCar, new Set(['4-01-1'])))?.id, '4-01-2');
	assert.equal(assignPlace(buildSeatMap(couchetteCar), 'upper')?.id, '2-01-3');
});

test('a full car has no place left', () => {
	const all = new Set(buildSeatMap(couchetteCar).map((p) => p.id));
	assert.equal(assignPlace(buildSeatMap(couchetteCar, all)), undefined);
});

test('renderSeatMap draws one line per cabin', () => {
	const map = buildSeatMap(couchetteCar, new Set(['2-01-2']));
	assert.equal(renderSeatMap(map), '01 [ ][x][ ][ ][ ][ ]\n02 [ ][ ][ ][ ][ ][ ]');
});
