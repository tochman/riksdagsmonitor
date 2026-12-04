# Unit Test Instructions: U3 u3-parliament-analytics

## Command

```
npx vitest run tests/analytics
```

Run it from the project root. It needs no setup beyond `npm ci`: fixtures live in `tests/fixtures/analytics/`, and the build-step test writes only to a temporary directory.

## Separate checks

- `npx tsc -p tsconfig.browser.json --noEmit`
- `npx tsc -p tsconfig.scripts.json --noEmit`
- `npx eslint src/browser/shared/analytics scripts/build-search-index.ts tests/analytics`

## Expected tests

| File | Tests (about) | What it covers |
|---|---|---|
| `records.test.ts` | 7 | parsers, skipped bad rows, government parties on a date |
| `periods.test.ts` | 5 | session, term, ISO week |
| `build-search-index.test.ts` | 5 | index file written; missing file or no rows fails; start date |
| `alignment.test.ts` | 6 | shares per session and term against the fixture (AC5.1.2) |
| `close-votes.test.ts` | 5 | ordering, ties, fields (AC5.2.1) |
| `attendance.test.ts` | 5 | party shares; "no data" for members (AC5.3.2) |
| `workload.test.ts` | 5 | received and reported per committee (AC5.4.1) |
| `forecast.test.ts` | 7 | expected weeks (AC8.11.3), too little data (AC8.11.4), basis (AC8.11.2) |
| `search.test.ts` | 8 | member, vote and document matches (AC2.4.2); no matches (AC2.4.3) |

## Coverage

The project floor (lines 80 / statements 80 / functions 70 / branches 70) is checked on the full suite by Build and Test. This unit targets at least 90% lines and 80% branches on `src/browser/shared/analytics/**` and `scripts/build-search-index.ts`.
