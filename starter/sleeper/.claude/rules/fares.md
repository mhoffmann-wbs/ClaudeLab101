---
paths:
  - 'src/fares.ts'
  - 'src/legacy/**'
  - 'test/fares.test.ts'
---

# Fares

- Work in integer cents and round once, at the end of a quote.
- `src/legacy/` is the old booking system's tariff. Read it, but don't change it: other systems
  load the same file.
