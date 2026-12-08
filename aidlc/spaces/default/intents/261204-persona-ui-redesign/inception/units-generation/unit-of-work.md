# Units of Work: Persona-led interface redesign (US-0403)

Eight units, split by area and where they run [Q1]. The building blocks come from `components.md`.

**Runtime [Q2]:**
- The free site stays one static deploy to S3 and CloudFront.
- Server pieces run as Supabase Edge Functions, plus scheduled GitHub Actions for the nightly jobs and a CloudFront edge function for the access check.

**Rule from the plan approval:** the browser never talks to Stripe or Supabase directly. It calls only our own Edge Functions, and the functions talk to Stripe and Supabase. The session lives in a secure HttpOnly cookie that the edge access check reads. The content security policy allows only our functions' address, so no Stripe or Supabase script is ever loaded in the page. Checkout is a redirect to Stripe's own page.

**Where the functions are served:** every Edge Function is reached under the site's own domain, at `riksdagsmonitor.com/api/<function>`, through a CloudFront route to Supabase. That way the HttpOnly session cookie, set for riksdagsmonitor.com, reaches every function in U1, U6, U7 and U8.

**Existing code used unchanged:** the CIA Data Library (`CiaDataAccess`) is outside every unit. U3, U4, U5 and U8 read it as it is.

| Unit ID | Directory | Kind | Components | Deployment | Complexity |
|---|---|---|---|---|---|
| U1 | u1-accounts | service | AccountSession, OpsSignals | Supabase Edge Functions (sign-in, sign-out, session), Supabase Auth and Postgres | M |
| U2 | u2-design-foundation | ui | DesignSystem, InterfaceI18n, SiteFrame | Static site (shared CSS, i18n resources, frame) | L |
| U3 | u3-parliament-analytics | library | ParliamentAnalytics, SiteSearch | Embedded: used at build time and in the browser | M |
| U4 | u4-public-pages | ui | HomePage, NewsCatalogue, ContentPages, LearnSection | Static site | L |
| U5 | u5-dashboards | ui | DashboardFramework, Dashboards | Static site | XL |
| U6 | u6-billing | service | Subscription | Supabase Edge Functions (checkout, plan change, Stripe webhook), Subscribe page in the static site | M |
| U7 | u7-email-and-alerts | service | Notifier, SavedSearchAlerts, BriefingPublisher | Supabase Edge Functions (saved searches), scheduled GitHub Action (nightly alerts), Resend | M |
| U8 | u8-members-area | service | MembersAccessGate, MembersContentBuilder, MembersArea, PersonalDataRequests | CloudFront edge function (access check), scheduled GitHub Action (nightly members files), Edge Functions (data download, delete account), members pages in the static site | L |

## U1 u1-accounts

- **Owns:** sign-in by email through Supabase Auth, sessions (30-day expiry, sign-out), the account record, and the health and error signals (OpsSignals).
- **Delivers:** Edge Functions `auth-sign-in`, `auth-callback`, `auth-sign-out` and `session`. They set and clear the HttpOnly session cookie and return the signed-in state to the frame.
- **Notes:** the functions verify the Supabase tokens on the server side, and the browser never holds a Supabase key. Signals cover sign-up and sign-in outcomes.

## U2 u2-design-foundation

- **Owns:**
  - Direction A tokens and themes;
  - interface text in 14 languages, with language detection and RTL;
  - the text quality checks (jargon, sentence case, key parity, native-check and copy-approval records);
  - the shared frame (skip link, header, menu, language picker, theme switch, Subscribe or account link, footer).
- **Delivers:** shared CSS custom properties replacing the old stylesheet page by page, i18next resources, a frame renderer used by every page, and build checks.
- **Notes:** the frame reads the signed-in state from U1's `session` function. If that fails, it falls back to signed out.

## U3 u3-parliament-analytics

- **Owns:** derived figures as pure functions, and the search index with its matching.
  - The figures: votes with the government, closest votes, attendance, committee workload and committee forecasts.
- **Delivers:** a TypeScript library with fixture-based unit tests, a build step that writes the search index, and a matcher reused by alerts.
- **Notes:** reads CIA data through the existing CIA Data Library. Public data only.

## U4 u4-public-pages

- **Owns:**
  - the homepage (hemicycle, this week, search entry, audience paths);
  - the news list and article layout, with empty states in the other 12 languages;
  - the long-text pages and the privacy page;
  - Learn, with its five lessons in English and Swedish.
- **Delivers:** page templates and generators on the new frame, and Cypress click-path tests.

## U5 u5-dashboards

- **Owns:** the shared dashboard layout and states, the hub, the nine existing dashboards, the politician dashboard and the four new views.
- **Delivers:** a dashboard framework module, migrated dashboards and new views drawing on U3.
- **Notes:** the largest unit. The existing dashboards are each 1,000 lines or more.

## U6 u6-billing

- **Owns:** the plans (€9 a month, €90 a year), checkout, Stripe Tax, the subscription status, plan changes and cancellation.
- **Delivers:**
  - Edge Functions `billing-checkout` (creates a Stripe Checkout session and returns its address), `billing-portal` and `stripe-webhook` (verifies the signature and updates the status);
  - the Subscribe page and its messages in the static site.
- **Notes:** Stripe keys live only in the functions' secrets. Status changes are reported to OpsSignals.

## U7 u7-email-and-alerts

- **Owns:** email through Resend, saved searches, nightly alert digests and briefing publishing.
- **Delivers:** Edge Functions `saved-searches` (list, save, delete), a scheduled GitHub Action for the nightly matching and digests, a briefing publish command, and email templates in the repo.
- **Notes:** sends only to active subscribers and logs every failure.

## U8 u8-members-area

- **Owns:** the access check in front of members files, the nightly members files (voting histories, forecasts), the members pages, and data download and account deletion.
- **Delivers:** a CloudFront edge function that verifies the session cookie and the active status, a scheduled GitHub Action that writes members files to the private store, the members pages, and Edge Functions `account-export` and `account-delete`.
- **Notes:** members files are never in the public bucket. The tests cover no cookie, an expired session and a lapsed subscription.

## Sources

- `components.md`, `decisions.md` (ADR-001 to ADR-008), `requirements.md`, `stories.md`
- `units-generation-questions.md`: eight units [Q1], Supabase with GitHub Actions and a CloudFront edge function [Q2]; plan approved with the rule that the browser calls only our Edge Functions

## Assumptions & Open Questions

- [assumption] The private store for members files is chosen in Code Generation for U8 (an S3 private prefix behind the CloudFront function, or Supabase Storage read through a function).
