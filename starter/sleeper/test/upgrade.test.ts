import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canUpgrade } from '../src/upgrade.ts';

test('a sleeper cabin is free on NT401', async () => {
	assert.equal(await canUpgrade('NT401', 22), true);
});

test('NT432 is fully booked', async () => {
	assert.equal(await canUpgrade('NT432'), false);
});
