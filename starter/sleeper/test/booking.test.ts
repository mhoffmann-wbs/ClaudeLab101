import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookingCode, createBooking } from '../src/booking.ts';

const date = new Date('2027-03-10');

test('bookingCode', () => {
	assert.equal(bookingCode('NT401', new Date('2027-12-24'), 7), 'NT401-1224-0007');
});

test('a couple gets both beds of the first free sleeper cabin', () => {
	const taken = new Set<string>();
	const booking = createBooking(
		{ routeId: 'NT401', travelDate: date, cls: 'sleeper', passengers: 2 },
		taken,
		1
	);
	assert.deepEqual(booking.places, ['4-01-1', '4-01-2']);
	assert.equal(booking.code, 'NT401-0310-0001');
	assert.equal(booking.totalCents, 48_720);
	assert.equal(taken.size, 2);
});

test('the next booking starts where the last one ended', () => {
	const taken = new Set(['4-01-1', '4-01-2']);
	const booking = createBooking(
		{ routeId: 'NT401', travelDate: date, cls: 'sleeper', passengers: 1 },
		taken,
		2
	);
	assert.deepEqual(booking.places, ['4-02-1']);
});
