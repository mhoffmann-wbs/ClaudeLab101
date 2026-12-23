---
description: Quotes the fare for a night-train trip. Use when someone asks what a route, a cabin class or a group trip costs.
argument-hint: '[route] [class] [passengers]'
arguments: [route, cls, passengers]
allowed-tools: Bash(node scripts/quote.ts *)
---

Quote the fare for $passengers passenger(s) on $route, class $cls.

## Routes

!`node scripts/quote.ts --routes`

## Steps

1. If the route or the class is missing, ask for it. One passenger is the default.
2. Get the price from `node scripts/quote.ts <route> <class> <passengers>`; don't work it out
   yourself.
3. Answer with the total, then the fare and the surcharge.
4. If the script fails, say why (an unknown route, no fare for that class yet) and give no price.
