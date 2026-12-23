// Upgrades: ask the availability service whether a sleeper cabin is still free.

/** Stand-in for the availability service; it answers within 0–25 ms. */
export async function freeSleeperCabins(routeId: string): Promise<number> {
	const latency = Math.random() * 25;
	await new Promise((resolve) => setTimeout(resolve, latency));
	return routeId === 'NT432' ? 0 : 3;
}

/** True if a sleeper cabin is free; false if none is or the service doesn't answer in time. */
export async function canUpgrade(routeId: string, timeoutMs = 100): Promise<boolean> {
	const timeout = new Promise<number>((resolve) => setTimeout(() => resolve(-1), timeoutMs));
	const free = await Promise.race([freeSleeperCabins(routeId), timeout]);
	return free > 0;
}
