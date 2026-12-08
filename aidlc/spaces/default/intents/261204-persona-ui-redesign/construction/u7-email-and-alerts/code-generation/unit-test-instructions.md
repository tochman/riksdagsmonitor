# Unit Test Instructions: U7 u7-email-and-alerts

## Framework and setup

- **Runner:** Vitest 5, the project's existing runner (`vitest.config.js`). Tests run on Node with happy-dom and the Web `Request`, `Response` and `fetch`. Nothing to install beyond `npm ci`.
- **Code under test:**
  - the runtime-neutral modules under `supabase/functions/_shared/{notify,alerts,briefings}/`;
  - the script folders `scripts/send-alerts/` and `scripts/publish-briefing/`;
  - `src/browser/home/save-search.ts`.
- **Not unit-tested:** the Deno entry point and the CLI shims are thin glue.

## How to run this unit's tests

Run from the project root. None of these check the coverage thresholds.

```bash
npx vitest run tests/supabase/migrations tests/supabase/notify tests/supabase/alerts tests/supabase/briefings tests/scripts/send-alerts.test.ts tests/scripts/publish-briefing.test.ts tests/home/save-search.test.ts tests/workflows/email-workflows.test.ts
```

```bash
npx tsc -p tsconfig.scripts.json --noEmit
```

```bash
npx tsc -p tsconfig.browser.json --noEmit
```

```bash
npx eslint supabase scripts/send-alerts scripts/publish-briefing src/browser/home tests/supabase tests/scripts tests/home tests/workflows
```

End-to-end, after building:

```bash
npx cypress run --spec cypress/e2e/save-search.cy.js
```

Don't run the full suite while building. It runs once near the end of the intent.

## Expected tests

The Standard strategy calls for 5 to 8 tests per component.

| File | Covers | Tests |
|---|---|---|
| `tests/supabase/migrations/email-alerts.test.ts` | Tables, unique keys, cascades, RLS, no email or body, kind parity | 6 |
| `tests/supabase/notify/resend.test.ts` | Request, auth, timeout, retry rules, typed errors | 6 |
| `tests/supabase/notify/notifier.test.ts` | Sent and failed logging, signal, no email in logs | 5 |
| `tests/supabase/notify/templates.test.ts` | English and Swedish, escaping, plain text, footer | 6 |
| `tests/supabase/alerts/store.test.ts` | List, save, delete, duplicate, limit, active owners, digest once | 7 |
| `tests/supabase/alerts/digest.test.ts` | Grouping, one per day, after last match, none, lapsed or deleted | 6 |
| `tests/supabase/alerts/handlers.test.ts` | 401, 403, Origin, save, 400, 409, duplicate, 404, list, 503 | 10 |
| `tests/supabase/briefings/parse.test.ts` | Front matter, missing fields, week format | 5 |
| `tests/supabase/briefings/publish.test.ts` | Publish, active only, failure logged, re-run, bad file | 6 |
| `tests/scripts/send-alerts.test.ts` | CLI wiring, exit codes, re-run sends nothing | 5 |
| `tests/scripts/publish-briefing.test.ts` | CLI arguments, exit codes | 4 |
| `tests/home/save-search.test.ts` | States, post, language, limit, retry | 7 |
| `tests/workflows/email-workflows.test.ts` | SHA pins, harden-runner first, permissions, secrets | 4 |
| `cypress/e2e/save-search.cy.js` | Search, save, confirmation, axe | 3 |

Each component has a happy path and at least two error or edge cases: Resend down, the database down, a lapsed subscriber, a re-run, an escaped value, a foreign Origin.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. It is measured once on the full suite near the end of the intent.
- **This unit's modules:** at least 90% of lines and 80% of branches.

## Mocking and stubbing

- **No network:** nothing calls Resend or Supabase. The handlers and jobs take ports, and the tests pass in-memory fakes made with `vi.fn()`.
- **Resend adapter:** tested with a fake `fetch`.
- **Time:** injected (`now: () => Date`).
- **Search index:** a small fixture in `tests/fixtures/email-alerts/search-index.json`.
- **Browser tests:** they stub `fetch` and the page language.

## Test data

- Only fake values: `reader@example.org`, `acct-1`, `re_test_key`, `briefings@example.org`.
- No real keys or addresses appear anywhere.
