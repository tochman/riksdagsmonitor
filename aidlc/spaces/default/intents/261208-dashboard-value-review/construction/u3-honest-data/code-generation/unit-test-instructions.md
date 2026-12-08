# Unit test instructions: U3 honest data (u3-honest-data)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`). The global `fetch` mock comes from the existing test setup. No new dependency.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/risk-dashboard.test.js tests/coalition-dashboard.test.js tests/party-dashboard.test.js tests/data-source-disclaimer.test.ts
```

This unit's tests:

```bash
npx vitest run tests/dashboards/no-invented-values.test.ts tests/risk-dashboard.test.js tests/coalition-dashboard.test.js tests/anomaly-detection.test.ts tests/party-dashboard.test.js tests/data-source-disclaimer.test.ts
```

The coverage reading for the four touched modules (Step 10) is a reading run, not a gate. It is a command of its own, with nothing after it:

```bash
npx vitest run tests/risk-dashboard.test.js tests/coalition-dashboard.test.js tests/anomaly-detection.test.ts tests/party-dashboard.test.js --coverage.enabled --coverage.include=src/browser/dashboards/risk-dashboard.ts --coverage.include=src/browser/dashboards/coalition-dashboard.ts --coverage.include=src/browser/dashboards/anomaly-detection.ts --coverage.include=src/browser/dashboards/party-dashboard.ts --coverage.thresholds.lines=0 --coverage.thresholds.functions=0 --coverage.thresholds.branches=0 --coverage.thresholds.statements=0
```

The zero thresholds apply to this one reading run only. `vitest.config.js` keeps 80/80/70/70, and this unit never changes them. Never run the full suite during the unit.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite.
- **Touched modules:** each of the four touched modules leaves the coverage exclusion list only when its own tests carry it to that floor. A module below it stays excluded, with the gap recorded for its dashboard unit.

## Mocking and stubbing

- **Fetch:** `vi.fn()` resolving a `Response` with a small CSV, or rejecting, per test. Restore it after each test, as `coalition-dashboard.test.js` does.
- **Charts:** stub `createChart` (or `window.Chart`) to capture the config, and assert on its datasets rather than on the canvas.
- **Page:** build the needed DOM in each test: the canvases, lists and their cards, by the ids the modules look up.
- **Guard test:** reads source files with `node:fs` and needs no mocks.

## Test data

- Small inline CSV strings with placeholder names, such as "Member A" and "Member B". No real member names.
- The risk fixture carries the export's real header (`person_id, …, absenteeism_violations, effectiveness_violations, discipline_violations, productivity_violations, collaboration_violations, …, risk_score, risk_level`), so the column mapping is tested against the true names.
