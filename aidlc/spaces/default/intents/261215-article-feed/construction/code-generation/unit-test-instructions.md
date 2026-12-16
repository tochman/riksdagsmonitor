# Unit Test Instructions: article feed and notifications (US-0210)

## Setup

Vitest 5 is already configured in `vitest.config.js` and nothing has to be installed. Run everything from the checkout where the work is done (branch `feat/us-0210-article-feed`).

## Commands

Existing tests that this work can affect. These must run before the first new test is written:

```bash
npx vitest run tests/newsroom/analyse tests/newsroom/publish tests/render-lib
```

New tests:

```bash
npx vitest run tests/article-feed tests/workflows/deploy-netlify.test.ts
```

During a step, run only the file being worked on, for example `npx vitest run tests/article-feed/evidence.test.ts`.

## Coverage

The project's floor (80% lines and statements, 70% functions and branches) is checked by Build and Test on the full suite. It is never lowered. Each function in `scripts/article-feed/` and `scripts/notify-article-feed.ts` has at least one test.

## Fakes

- The receiver of notifications and the site whose headers are checked are fakes passed in as `fetch`. No test uses the network.
- Time and pauses are passed in, so no test waits.
- A secret in a test is an obvious test value of at least 32 characters.

## Test data

Articles are made in a temporary folder by the tests, and removed afterwards. One test reads the two real evidence files of 2026-12-15. Build and deploy tests read the workflow as YAML and never run it.
