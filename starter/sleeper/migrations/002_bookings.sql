CREATE TABLE bookings (
	code TEXT PRIMARY KEY,
	route_id TEXT NOT NULL REFERENCES routes (id),
	travel_date TEXT NOT NULL,
	cabin_class TEXT NOT NULL CHECK (cabin_class IN ('seat', 'couchette', 'sleeper')),
	places TEXT NOT NULL,
	total_cents INTEGER NOT NULL,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX bookings_route_date ON bookings (route_id, travel_date);
