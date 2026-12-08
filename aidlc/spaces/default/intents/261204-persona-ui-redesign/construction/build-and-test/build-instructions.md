# Build Instructions: 261204-persona-ui-redesign

## Dependencies

- Node.js 26 and npm, as pinned in `.nvmrc` and `package.json` `engines`.
- Install with `npm ci` from the project root. The intent adds no npm dependency: Stripe, Resend, Supabase Auth, Storage and PostgREST are all called with `fetch`.
- Cypress 16 downloads its binary during `npm ci`. Lighthouse runs through `npx lighthouse` (version 12), and is not a project dependency.
- The Supabase CLI is needed only to deploy the Edge Functions and migrations (`supabase db push`, `supabase functions deploy`). The build and the tests don't need it.

## Environment

- **Build and tests:** none needed. All tests use in-memory fakes, so they need no network, keys or local services.
- **Deployed Edge Functions:** these Supabase secrets, set with `supabase secrets set`, never committed:
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_ORIGIN`;
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` (U6);
  - `RESEND_API_KEY`, `EMAIL_FROM` (U7).
- **Scheduled workflows** (`nightly-alerts.yml`, `publish-briefing.yml`, `nightly-members-content.yml`): GitHub secrets `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM` and `SITE_ORIGIN`, plus the `briefing` environment with required reviewers.
- **Maintainer setup lists:** each unit's `code-summary.md` (U1, U6, U7, U8) lists the dashboard settings, including Stripe products, prices and tax, and Resend DNS (SPF, DKIM, DMARC).

## Build

```bash
npm ci
npm run build
```

- `npm run build` runs `prebuild` first: image optimisation, vendor copies, the CSV contracts fixture, `build-search-index` (U3), `build-dashboard-summaries` (U5), the homepage, content and Learn generators (U4, U6, U8), and the sitemap.
- Then `vite build` writes `dist/`.
- The full build takes 15 minutes or more.

## Verify the build

```bash
npx tsc -p tsconfig.browser.json --noEmit
npx tsc -p tsconfig.scripts.json --noEmit
npx eslint .
npm run htmlhint
npx vite preview --port 4173   # then open http://localhost:4173/
```

Check:
- `dist/` holds `index.html`, `dashboard/`, `dashboards/*.html`, `subscribe/`, `account/`, `sign-in/`, `members/**`, `cia-data/summaries/*.csv` and `data/search-index.json`;
- the members and sign-in pages carry `noindex` and are not in `sitemap.xml`.

## Troubleshooting

- **`dist/cia-data/` missing:** the bundle was built with `npx vite build` alone. Run `npm run build` so `prebuild` runs too. `tests/dashboard-bundle-integrity.test.ts` checks for this.
- **Out of memory in Vitest:** use the npm scripts, which set `NODE_OPTIONS=--max-old-space-size`.
- **Cypress can't reach the server:** start `npx vite preview --port 4173` first, or use `npm run e2e`, which builds, serves and runs.
- **`check-interface-text` fails:** a new `t()` key is missing from one of the 14 locale files, or a text rule in `i18n/text-rules.json` failed. The message names the key and the locale.
