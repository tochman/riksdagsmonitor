# Unit test instructions: U2 Profile foundation (u2-profile-foundation)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/public-pages/dashboard-gate-offer.test.ts
```

This unit's Vitest files (add the sitemap's test file to the list once Step 6 names it):

```bash
npx vitest run tests/dashboard-summaries/profiles-module.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/generate-content-pages/profiles.test.ts tests/profiles/profile-view.test.ts tests/profiles/profile-gate.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/public-pages/dashboard-gate-offer.test.ts
```

Interface texts:

```bash
npm run check:interface-text
```

The profiles Cypress spec, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/profiles.cy.js
```

Never run the full suite during the unit.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New files:** the builder module, the profile summaries, the generator, ProfileView, the Votes tab and the page entry reach the floor through their own tests.

## Mocking and stubbing

- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `data-builder.test.ts` does. One minister fixture row has a ministry title with a quoted comma.
- **Generator:** fixture index and roles rows are passed in, and the written HTML is parsed with happy-dom's `DOMParser`. No real file is written outside a temporary directory.
- **ProfileView:** `fetch` is stubbed:
  - the person figure file, as a fixture or a 404;
  - the members' file, with a vote list, an empty list, a 401, a 403 and a failure.
- **Gate:** `readAccess` is stubbed for each state, and the dynamic import is mocked to check that it happens once, and only in `subscribed`.
- **Cypress:** `cy.intercept` stubs `/api/subscription-status` and `/api/members-file` for the subscribed case.

## Test data

- **Person ids:** fixtures use made-up ids that keep a leading zero and differ in length (`0123`, `0004567890123`).
- **People:** made-up names, such as "Member A" and "Minister B". No real person's name or record is used in a fixture.
- **Real data:** the run against the real data (Step 4) is a check of counts and samples, not a test fixture.
