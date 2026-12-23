// Writes the Night Train booking logs for March 2026 into starter/sleeper/logs/, one file a day.
// Deterministic (seeded), so a rerun writes the same bytes. The story they hold, for the Session
// Explorer and subagents/delegate: from 3 March the agency channel books groups (3–6 people) on
// NT401 into couchettes, and every one of those fails with "No fare for couchette yet" (the
// starter's real error: src/fares.ts has no couchette fare). Before that, agency groups booked
// seats and sleepers. Run: node scripts/make_logs.mjs

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(import.meta.dirname, '..', 'starter', 'sleeper', 'logs');

let seed = 401;
function rand() {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));

const ROUTES = { NT401: 1160, NT415: 1010, NT432: 940 };
const PER_KM = { seat: 9, sleeper: 21 };
const SEASON = new Set([6, 7, 8, 12]);

/** As src/fares.ts and src/legacy/tariff.cjs compute it (no whole-cabin bookings in the logs). */
function quote(route, cls, pax, travel) {
	const base = Math.round(ROUTES[route] * PER_KM[cls]) * pax;
	const month = travel.getUTCMonth() + 1;
	let s = SEASON.has(month) ? base * 0.15 : 0;
	if (cls === 'seat' && month === 12) s += 300;
	return { base, surcharge: Math.round(s) };
}

const pad = (n, w = 2) => String(n).padStart(w, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const counters = {};
for (let day = 1; day <= 31; day++) {
	const lines = [];
	const t0 = Date.UTC(2026, 2, day, 6, 0, 0);
	let t = t0;
	const at = () => {
		t += int(4, 70) * 1000 + int(0, 999);
		return new Date(t).toISOString();
	};
	lines.push(`${at()} INFO  service.start version=0.4.${day < 12 ? 2 : 3} node=v22.18.0`);
	const requests = 86;
	for (let i = 0; i < requests; i++) {
		const route = rand() < 0.55 ? 'NT401' : pick(['NT415', 'NT432']);
		const agent = rand() < 0.3 ? 'agency' : pick(['web', 'web', 'app']);
		const group = agent === 'agency' && rand() < 0.5;
		const pax = group ? int(3, 6) : pick([1, 1, 2, 2, 2]);
		const travel = new Date(t0 + int(2, 40) * 86_400_000);
		const req = `req=${pad(day)}${pad(i, 4)}`;
		let cls = pax === 2 && rand() < 0.6 ? 'sleeper' : pick(['seat', 'seat', 'sleeper']);
		if (group && route === 'NT401' && day >= 3) cls = 'couchette';
		const head = `route=${route} date=${ymd(travel)} cls=${cls} pax=${pax} agent=${agent} ${req}`;
		lines.push(`${at()} DEBUG quote.requested ${head}`);
		if (cls === 'couchette') {
			lines.push(`${at()} ERROR quote.failed ${head} error="No fare for couchette yet"`);
			lines.push(`${at()} WARN  booking.failed ${head} error="No fare for couchette yet"`);
			continue;
		}
		const q = quote(route, cls, pax, travel);
		lines.push(
			`${at()} DEBUG quote.ok ${head} base_cents=${q.base} surcharge_cents=${q.surcharge} ms=${int(3, 40)}`
		);
		if (rand() < 0.08) {
			lines.push(`${at()} WARN  booking.failed ${head} error="Sold out: ${cls} on ${route}"`);
			continue;
		}
		const key = `${route}-${ymd(travel)}`;
		counters[key] = (counters[key] ?? 0) + 1;
		const code = `${route}-${pad(travel.getUTCMonth() + 1)}${pad(travel.getUTCDate())}-${pad(counters[key], 4)}`;
		lines.push(
			`${at()} INFO  booking.created ${head} code=${code} total_cents=${q.base + q.surcharge}`
		);
	}
	writeFileSync(join(out, `bookings-2026-03-${pad(day)}.log`), lines.join('\n') + '\n');
}
console.log(`logs → ${out}`);
