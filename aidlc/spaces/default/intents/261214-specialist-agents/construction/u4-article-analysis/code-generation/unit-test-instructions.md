# Unit Test Instructions: U4 `u4-article-analysis`

## Framework and setup

- Vitest 5 with the repository's `vitest.config.js` (happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test). No configuration change is needed.
- Node 26 (`.nvmrc`). Install with `npm ci`.

## Run this unit's tests

The runner command, runnable before the first test-first cycle:

```bash
npx vitest run tests/newsroom/analyse/
```

With the aggregator's rule and the integration test, once they are written:

```bash
npx vitest run tests/newsroom/analyse/ tests/newsroom/integration/u4-analyse.test.ts tests/render-lib/coverage-report-date.test.ts
```

The existing tests of the one changed file, the aggregator, run once after Step 7 and once at the end:

```bash
npx vitest run tests/render-lib-leaf-modules.test.ts tests/section-title-i18n.test.ts tests/render-lib.test.ts
```

Type and lint checks for this unit:

```bash
npx tsc --noEmit -p tsconfig.scripts.json
```

```bash
npx eslint scripts/newsroom tests/newsroom scripts/render-lib/aggregator/aggregate.ts tests/render-lib/coverage-report-date.test.ts
```

Following the team rule, only new and changed tests run while the work is in progress. The tests of U1 to U3 run again only through the approved unit check command and the one full run at the end of the intent.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70, set in `vitest.config.js`) is measured by Build and Test on the full suite. A unit-scoped run does not judge it, and the threshold is never changed.
- U4's own target is at least 90% lines and 85% branches for the modules under `scripts/newsroom/analyse/`. Check it with:

```bash
npx vitest run tests/newsroom/analyse/ tests/newsroom/integration/u4-analyse.test.ts --coverage --coverage.include='scripts/newsroom/analyse/**' --coverage.thresholds.lines=90 --coverage.thresholds.branches=85
```

## Mocking and stubbing

- **Claude**: never called. Unit tests pass a fake gateway that returns scripted `CallResult` values and records the requests. `job.test.ts` and the integration tests use U1's real gateway and guard with a fake client, as U1's own tests do.
- **Clock**: U1's `TestClock`, for the deadline and for minutes per article.
- **Files**: each test that writes uses its own temporary run folder (`fs.mkdtempSync` under the OS temp directory), removed in `afterEach`. A failing write is simulated through injected file operations.
- **The aggregator, the four checks and U3's check**: the real ones, in `gate.test.ts` and the integration tests. `article.test.ts` and `job.test.ts` may replace the gate and the translator with fakes.
- **The repository's articles**: the comparison with earlier titles reads a temporary folder with made-up days, never `analysis/daily/`.

## Test data

- Bundles are made with the existing builders in `tests/newsroom/bundle/builders.ts`.
- One helper file builds a good ordinary article and a good election article for given documents. The tests of the gate change one thing at a time in them.
- All documents and articles are made up. No reader or member data anywhere.
