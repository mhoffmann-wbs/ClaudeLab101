// The Night Train starter repo (`starter/sleeper/`), which the terminal tasks run in.
// Phase 1 builds it and zips it into static/downloads/; until then there is nothing to download.

/** Path of the zip under static/, or undefined while the starter repo doesn't exist yet. */
export const STARTER_ZIP: string | undefined = undefined;

/** The folder the zip unpacks to. */
export const STARTER_DIR = 'sleeper';
