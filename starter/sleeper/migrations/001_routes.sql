CREATE TABLE routes (
	id TEXT PRIMARY KEY,
	origin TEXT NOT NULL,
	destination TEXT NOT NULL,
	departs TEXT NOT NULL,
	arrives TEXT NOT NULL,
	distance_km INTEGER NOT NULL
);

INSERT INTO routes VALUES
	('NT401', 'Hamburg', 'Vienna', '20:14', '09:32', 1160),
	('NT415', 'Brussels', 'Prague', '19:05', '08:47', 1010),
	('NT432', 'Zurich', 'Rome', '21:40', '09:15', 940);
