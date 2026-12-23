# sleeper

Booking code for the Night Train sleeper line. Node 22.18 or newer runs the TypeScript files
directly; there are no dependencies to install.

<!-- Keep this file short: it loads in every session. Folder-specific notes go in that folder. -->

## Commands

- `npm test` runs all tests.
- `npm run db:migrate` applies `migrations/` to `data/sleeper.db`.

## Conventions

- Prices are integer cents, never floats.
- Route codes look like `NT401`; car numbers start at 1.
