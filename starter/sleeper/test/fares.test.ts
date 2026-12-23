import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatEuros, quote } from '../src/fares.ts';

const march = new Date('2027-03-10');
const july = new Date('2027-07-02');
const december = new Date('2027-12-20');

test('a sleeper bed off season costs the distance fare', () => {
	const q = quote('NT401', 'sleeper', 1, march);
	assert.equal(q.baseCents, 24_360);
	assert.equal(q.surchargeCents, 0);
	assert.equal(q.totalCents, 24_360);
});

test('a whole sleeper cabin in summer pays the season and the cabin supplement', () => {
	const q = quote('NT401', 'sleeper', 2, july, { wholeCabin: true });
	assert.equal(q.baseCents, 48_720);
	assert.equal(q.surchargeCents, 7_308 + 24_360);
	assert.equal(q.totalCents, 80_388);
});

test('a seat in December pays the season and the reservation fee', () => {
	const q = quote('NT415', 'seat', 1, december);
	assert.equal(q.totalCents, 9_090 + 1_664);
});

test('couchettes have no fare yet', () => {
	assert.throws(() => quote('NT401', 'couchette', 1, march), /No fare for couchette/);
});

test('unknown routes and empty groups are refused', () => {
	assert.throws(() => quote('NT999', 'seat', 1, march), /Unknown route/);
	assert.throws(() => quote('NT401', 'seat', 0, march), /At least one passenger/);
});

test('formatEuros', () => {
	assert.equal(formatEuros(80_388), '€803.88');
});
