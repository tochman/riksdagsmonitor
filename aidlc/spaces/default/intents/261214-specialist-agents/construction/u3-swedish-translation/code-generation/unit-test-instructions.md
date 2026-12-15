# Unit Test Instructions: U3 `u3-swedish-translation`

## Framework and setup

- Vitest 5 with the repository's `vitest.config.js` (happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test). No configuration change is needed.
- Node 26 (`.nvmrc`). Install with `npm ci`.

## Run this unit's tests

The runner command, runnable before the first test-first cycle:

```bash
npx vitest run tests/newsroom/translate/
```

With the integration test and the changed ownership tests, once they are written:

```bash
npx vitest run tests/newsroom/translate/ tests/newsroom/integration/u3-translate.test.ts tests/validate-file-ownership-exec-brief.test.ts
```

Type and lint checks for this unit:

```bash
npx tsc --noEmit -p tsconfig.scripts.json
```

```bash
npx eslint scripts/newsroom tests/newsroom scripts/validate-article-translations.ts scripts/validate-file-ownership.ts tests/validate-file-ownership-exec-brief.test.ts
```

Following the team rule, only these new and changed tests run while the work is in progress. The tests of U1 and U2 run again only through the approved unit check command and the one full run at the end of the intent.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70, set in `vitest.config.js`) is measured by Build and Test on the full suite. A unit-scoped run does not judge it, and the threshold is never changed.
- U3's own target is at least 90% lines and 85% branches for the modules under `scripts/newsroom/translate/`. Check it with:

```bash
npx vitest run tests/newsroom/translate/ tests/newsroom/integration/u3-translate.test.ts --coverage --coverage.include='scripts/newsroom/translate/**' --coverage.thresholds.lines=90 --coverage.thresholds.branches=85
```

## Mocking and stubbing

- **Claude**: never called. The translator takes a gateway object, and unit tests pass a fake that returns scripted `CallResult` values and records the requests. The integration test uses U1's real gateway with a fake client, as U1's own tests do.
- **Files**: each test that writes uses its own temporary run folder (`fs.mkdtempSync` under the OS temp directory), removed in `afterEach`. A failing write is simulated through injected file operations, as in U2's `write.ts`.
- **The command**: its main function takes the arguments and an output function and returns the exit code, so tests need no child process.
- **Dictionaries and section titles**: the real ones are used, because the size limit is about them.

## Test data

- Short English and Swedish article pairs, written inline in the tests.
- One longer pair in the tests' helper file, with every construct the check reads: headings, tables, a diagram, links, comments, references and figures. The full-length texts for the time test are built by repeating it.
- The articles are made up. No reader or member data anywhere.
