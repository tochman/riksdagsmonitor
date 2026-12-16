# Test Results: article feed (US-0210)

Run on 2026-12-15 on commit `0282876235`, with Node 22.23.5 on Linux.

## Build

`npm run build`: exit code 0. 520 articles in `dist/feed/v1`, 1,463 pages in `dist/`.

## Tests

| Command | Result |
|---|---|
| `npm run test:coverage` (full suite, once) | exit code 0. 550 files, 8,043 tests: 8,004 passed, 0 failed, 39 skipped |
| `tests/dashboard-bundle-integrity.test.ts` after the build | 35 passed. They were skipped above because no built site existed yet |
| `tests/design-foundation/cascade-layers.test.ts` after the build | 9 passed, including the 3 skipped above |

One test is still skipped: `tests/mcp-client-smoke.test.ts`, which is off unless asked for. It is not part of this work.

The unit test commands from Code Generation are part of the full suite and were not run again.

## Coverage

The thresholds in `vitest.config.js` are unchanged.

| | Floor | Result |
|---|---|---|
| Lines | 80% | 93.5% |
| Statements | 80% | 92.08% |
| Functions | 70% | 95.05% |
| Branches | 70% | 83.13% |

Lines covered in the new files: `feed.ts` 66 of 66, `evidence.ts` 40 of 40, `notify-article-feed.ts` 68 of 69, `build-article-feed.ts` 38 of 40, `probe-headers.ts` 28 of 31. The report is in `builds/coverage/` in the checkout.

## Other checks

| Check | Result |
|---|---|
| Every article in the index has its file, with the same version | yes, 520 of 520 |
| Every page link in the feed leads to a built page | yes |
| The feed after two different builds | identical |
| All articles rendered with the code before and after this work | 1,049 pages and 392 article texts, identical apart from build times |
| `node_modules` check with `npm audit --omit=dev` | 2 known faults, in `cross-spawn` and `ws`. Both were there before and are to be fixed in a pull request of their own |
| `scripts/probe-headers.ts` against the live site | fails, as it should: the site lacks four security headers and has no feed yet |

## Failures

None.

## Found, not changed

`scripts/render-articles.ts` prints too low a number of rendered pages, since it adds up the total from several tasks at once. The pages are right. The fault was there before this work.
