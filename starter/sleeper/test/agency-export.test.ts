import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEADER, toCsv } from '../tools/agency-export/src/export.ts';

test('the agency export writes one CSV line per booking', () => {
	const csv = toCsv([
		{
			code: 'NT401-0310-0001',
			routeId: 'NT401',
			travelDate: '2027-03-10',
			cls: 'sleeper',
			places: ['4-01-1', '4-01-2'],
			totalCents: 48_720
		}
	]);
	assert.equal(csv, `${HEADER}\nNT401-0310-0001,NT401,2027-03-10,sleeper,4-01-1 4-01-2,487.20\n`);
});
