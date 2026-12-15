# Unit Test Instructions: U2 `u2-bundle-collector`

## Framework and setup

- Vitest 5 with the repository's `vitest.config.js` (happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test). No configuration change is needed: `tests/**/*.test.ts` is already in the test include, and `scripts/**/*.ts` is in the coverage include.
- Node 26 (`.nvmrc`). Install with `npm ci`.

## Run this unit's tests

The runner command, runnable before the first test-first cycle:

```bash
npx vitest run tests/newsroom/collect/ tests/newsroom/bundle/ tests/newsroom/integration/u2-collect.test.ts
```

Type and lint checks for this unit:

```bash
npx tsc --noEmit -p tsconfig.scripts.json
```

```bash
npx eslint scripts/newsroom tests/newsroom
```

Following the team rule, only these new tests run while the work is in progress. U1's tests run again only through the approved unit check command and the one full run at the end of the intent.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70, set in `vitest.config.js`) is measured by Build and Test on the full suite. A unit-scoped run does not judge it, and the threshold is never changed.
- U2's own target is at least 90% lines and 85% branches for the modules under `scripts/newsroom/collect/` and `scripts/newsroom/bundle/`. The entry file `scripts/newsroom/collect.ts` and the hand-run `scripts/newsroom/tools/record-search-fixtures.ts` are left out of this unit target. Check it with:

```bash
npx vitest run tests/newsroom/collect/ tests/newsroom/bundle/ tests/newsroom/integration/u2-collect.test.ts --coverage --coverage.include='scripts/newsroom/collect/**' --coverage.include='scripts/newsroom/bundle/**' --coverage.thresholds.lines=90 --coverage.thresholds.branches=85
```

## Mocking and stubbing

- **Riksdag MCP, IMF, SCB, Riksbank, val.se**: never called. The collector takes a `CollectClients` object, and tests pass a fake that can do four things:
  - return scripted rows;
  - throw with a given error;
  - return 500 rows;
  - never resolve, for budget tests.
- **Guarded fetch**: tested on its own with a fake underlying `fetch` passed into `installGuardedFetch`. Each test restores `globalThis.fetch` in `afterEach`.
- **Wake-up**: `wakeMcp` takes the fetch function, so tests pass a fake that answers with JSON, with SSE text, or by failing.
- **Time**: the collector, the phases and the wake-up take U1's `Clock`, and tests use its test clock. The guarded fetch's abort behaviour uses Vitest fake timers. The clients' internal waits are never exercised, because the clients are faked at the `CollectClients` boundary.
- **Run log**: the tests use U1's real `openRunLog` against a temporary run folder, so `setFields`, `setStopReason` and `addNote` are exercised for real.
- **Files**: each test that writes uses its own temporary run folder (`fs.mkdtempSync` under the OS temp directory), removed in `afterEach`.

## Test data

- `tests/fixtures/newsroom/search-dokument-{prop,mot,bet,ip}.json`: recorded `search_dokument` replies, 10 rows each (plan Step 16).
- Small inline rows for the scoring, filling and window tests.
- A small handmade val.se-like result file for the parser test, built inline in the test. The real 2026 files do not exist yet.
- No reader, member or Supabase data anywhere.
