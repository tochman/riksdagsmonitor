# Test Results: Independent Review of Each Article (US-0209)

Run on 2026-12-16 on the uncommitted work on `feat/article-review`, with Node 22.23.5 on Linux. CI uses Node 26.

## Build

| Command | Result |
|---|---|
| `npx tsc --noEmit -p tsconfig.scripts.json` | exit code 0 |
| `npx tsc --noEmit -p tsconfig.browser.json` | exit code 0 |
| `npx vite build --outDir builds/site-check` | exit code 0 |
| `npx tsx scripts/newsroom/weekly-review.ts` without settings | stops at once with `NEWSROOM_RUN_DIR is not set`, as it should |

The full `npm run build` was not run. It changes hundreds of tracked files, and this work does not touch the site. CI runs it on the pull request.

## Tests

| Command | Result |
|---|---|
| `npm run test:coverage` (full suite, once) | exit code 1. 8,262 tests: 8,260 passed, 1 failed, 1 skipped |
| The failed test, all newsroom tests and all workflow tests, after `npm ci` | exit code 0. 97 files, 1,519 passed |

The full suite was not repeated after `npm ci`, because the project runs it only once for each piece of work. The unit test commands from Code Generation are part of it.

The skipped test is off unless asked for, and is not part of this work.

## Failures

**`tests/minify-script-escaping.test.ts`: "keeps an escaped '<' escaped inside a JSON data block"**

- **What failed:** expected one `<script>` in the minified page, got two.
- **Cause:** the packages installed on this computer were older than the lock file. `html-minifier-next` was 6.2.4, and pull request #24 had locked 9.1.4 to fix this very fault. In all, 27 packages had an older version and one was missing.
- **Fix:** `npm ci`, which installs what the lock file says. No file in the repository changed. The test then passed.
- **This work:** not involved. The test is about the site's page minifier.

## Coverage

From the full run. The thresholds in `vitest.config.js` are unchanged, and all four were met.

| | Floor | Result |
|---|---|---|
| Lines | 80% | 93.6% |
| Statements | 80% | 92.19% |
| Functions | 70% | 95.13% |
| Branches | 70% | 83.37% |

Statements covered in the new code: all in `guides.ts`, `outcome.ts`, `request.ts`, `review.ts`, `weekly/articles.ts` and `weekly/week.ts`; `report.ts` 45 of 46, `weekly/job.ts` 43 of 44, `weekly/report.ts` 33 of 35, `weekly-review.ts` 11 of 16. The report was written to `builds/coverage/`.

## Other checks

| Check | Result |
|---|---|
| ESLint | One error, in `.cache/u1-foundation/legacy-usage.ts`: an old local file that is not in the repository, so CI does not see it. No errors in the repository's own files |
| Knip, the blocking part | exit code 0 |
| `npm audit --omit=dev` | 0 known faults |

## Not run

- **Cypress:** this work changes nothing in the site. CI runs the specs its path filters select.
- **A real Claude call and a real draft on GitHub:** both need the maintainer to start the newsroom after the merge.
