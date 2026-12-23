# sleeper

Booking code for the Night Train sleeper line: three night routes, seat, couchette and sleeper
cars, fares and seat maps. It is the practice repo for ClaudeLab101: every terminal task in the app
runs in this folder.

## Requirements

Node.js 22.18 or newer. There is nothing to install: Node runs the TypeScript files directly and
the database is SQLite from `node:sqlite`.

```bash
npm test                 # node --test
npm run db:migrate       # creates data/sleeper.db and applies migrations/
npm run seatmap -- 4     # seat map of car 4
```

## Layout

| Path             | What it is                                                             |
| ---------------- | ---------------------------------------------------------------------- |
| `src/routes.ts`  | the routes (`NT401` Hamburg–Vienna, …)                                 |
| `src/cabins.ts`  | cabin classes and the cars of a train                                  |
| `src/seatmap.ts` | places in a car, assigning a place, drawing a seat map                 |
| `src/fares.ts`   | prices per kilometre plus surcharges                                   |
| `src/legacy/`    | the surcharge tariff from the old booking system (JavaScript)          |
| `src/booking.ts` | booking codes and booking a group into a car                           |
| `src/upgrade.ts` | asks the availability service for a free sleeper cabin                 |
| `migrations/`    | SQL migrations, applied by `npm run db:migrate`                        |
| `tools/`         | the agency export, a small tool with its own `src/` and `.env`         |
| `lab/`           | Claude Code settings for the ClaudeLab101 terminal tasks               |
| `CLAUDE.md`      | instructions Claude Code loads in every session here                   |
| `.claude/rules/` | more instructions: testing, and fares (only when Claude works on them) |

`.env` (and `tools/agency-export/.env`) hold local settings. Their values are fake; they are there
so there is a secret to protect.

## Terminal tasks

Each task in ClaudeLab101 tells you how to start Claude Code here, usually with the settings file
of its module:

```bash
claude --permission-mode default --settings lab/allow-deny.json
```
