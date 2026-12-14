# Unit Test Instructions: U1 `u1-claude-budget`

## Framework and setup

- Vitest 5 with the repository's `vitest.config.js` (happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test). No configuration change is needed: `tests/**/*.test.ts` is already in the test include, and `scripts/**/*.ts` is in the coverage include.
- Node 26 (`.nvmrc`). Install with `npm ci`.

## Run this unit's tests

The runner command, runnable before the first test-first cycle:

```bash
npx vitest run tests/newsroom/
```

While U1 is the only unit under `tests/newsroom/`, this path selects U1's tests only. Once later units add tests there, use the exact paths:

```bash
npx vitest run tests/newsroom/claude/ tests/newsroom/budget/ tests/newsroom/run-log/ tests/newsroom/integration/u1-three-jobs.test.ts
```

Type and lint checks for this unit:

```bash
npx tsc --noEmit -p tsconfig.scripts.json
```

```bash
npx eslint scripts/newsroom tests/newsroom
```

Following the team rule, only these new tests run while the work is in progress. The full suite runs once, at the end of the intent.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70, set in `vitest.config.js`) is measured by Build and Test on the full suite. A unit-scoped run does not judge it, and the threshold is never changed.
- U1's own target is that every module under `scripts/newsroom/{claude,budget,run-log,shared}/` reaches at least 90% lines and 85% branches. Check this with the following separate command, whose exit code reflects only the U1 files:

```bash
npx vitest run tests/newsroom/ --coverage --coverage.include='scripts/newsroom/**' --coverage.thresholds.lines=90 --coverage.thresholds.branches=85
```

## Mocking and stubbing

- **Claude API**: never called. `gateway.ts` takes a client implementing a small interface (`countTokens`, `stream`). Tests pass a fake that can do four things:
  - return a scripted reply, usage and stop reason;
  - throw an error with a given status, error type and headers;
  - never resolve, for the abort tests;
  - throw mid-stream, to simulate a killed job.
- **Time**: every component takes a `Clock`. Tests use the test clock from `scripts/newsroom/shared/clock.ts` to advance time for backoff, deadlines and aborts, with no real waiting.
- **Environment**: `client.test.ts` sets and clears `ANTHROPIC_API_KEY` with `vi.stubEnv` and restores it after each test. The key value is a fake `sk-ant-test-…` string.
- **Files**: each test that writes uses its own temporary run folder (`fs.mkdtempSync` under the OS temp directory), removed in `afterEach`.

## Test data

- Price data: the shipped `scripts/newsroom/claude/prices.json` for the contract test, and small inline price tables for the other tests.
- Run logs and journals: built in each test from typed helpers in `tests/newsroom/helpers.ts`. Malformed files are written as raw strings.
- No fixtures from the real API and no real Riksdag data are needed.
