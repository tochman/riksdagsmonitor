# Architecture Decisions: Persona-led interface redesign (US-0403)

## ADR-001: A shared design system and page frame, separate from the pages

- **Context:** every page is redesigned in Direction A (FR1.1), with one frame (FR1.3), dark theme (FR1.5), 14 languages and RTL (FR1.6, FR1.7). Today each page carries its own copy of the frame and a 14,165-line stylesheet (`component-inventory.md`).
- **Decision:** three components own the shared layer. DesignSystem holds the tokens and themes, InterfaceI18n holds the text and languages, and SiteFrame holds the header, menu and footer. Pages depend on them and never restyle them.
- **Consequences:** the look, contrast and focus rules are fixed in one place and tested once. A frame change touches every page at once, so it needs Cypress coverage on each page type. The old stylesheet is retired page by page.
- **Alternatives Rejected:** (a) restyling each page separately, which is what caused the clutter and drift today; (b) a CSS framework, which the team's code style forbids.
- **Security and compliance:** none beyond keeping the existing CSP and no inline styles.

## ADR-002: Accounts and sign-in with Supabase Auth

- **Context:** the subscription needs accounts and sessions (FR8.3, NFR5). The site has none today, and the maintainer chose an outside provider [Q1].
- **Decision:** AccountSession wraps Supabase Auth for sign-in by email and session tokens. Accounts, subscription status and saved searches live in Supabase Postgres. Sessions expire after 30 days without use.
- **Consequences:** there's no identity code to write and one place holds the account data. It adds a second vendor beside AWS. The edge check must verify Supabase-issued tokens (signing keys fetched and cached at the edge). Personal data is held by Supabase, so the region must be in the EU, with a data processing agreement.
- **Alternatives Rejected:** (a) Amazon Cognito, which stays in AWS but needs more glue for the data the site stores alongside accounts; (b) the payment provider's customer login only, which has no session token for the access gate and no store for saved searches.
- **Security and compliance:** tokens are short-lived and refreshed; the gate verifies the signature and expiry; no passwords are stored by the site. GDPR: EU region, data processing agreement, export and deletion (PersonalDataRequests).

## ADR-003: Payments with Stripe Billing and Stripe Tax

- **Context:** anyone worldwide can subscribe (FR8.2), with correct tax (NFR7), at €9 a month or €90 a year [Q5]. The maintainer chose Stripe [Q2].
- **Decision:** Subscription uses Stripe Checkout and Billing, with Stripe Tax calculating tax. Plan changes and cancellation use Stripe's customer portal, and Stripe webhooks update the subscription status in Supabase.
- **Consequences:** no card data ever reaches the site. **The maintainer is the seller**: Stripe calculates tax, but the maintainer must register and file where thresholds are met (for example EU VAT through the One-Stop Shop, UK VAT and US states). This is an ongoing legal and accounting task outside the code. Webhooks need a small server function (Units Generation decides where it runs).
- **Alternatives Rejected:** (a) Paddle as merchant of record, which removes the tax filing burden but takes a higher fee and is less flexible; (b) Lemon Squeezy, similar to Paddle and smaller.
- **Security and compliance:** webhook signatures are verified; Stripe keys stay in a secrets manager, never in the repo; PCI scope stays with Stripe (Checkout).

## ADR-004: Email through Resend

- **Context:** the briefing and alerts go by email (FR8.7, AC8.12.2), failures are logged (NFR9), and the maintainer chose Resend [Q3].
- **Decision:** Notifier is the only component that talks to Resend. Templates live in the repo, in the subscriber's language, and every failure is recorded.
- **Consequences:** one template system for the briefing and alerts. The sending domain needs SPF, DKIM and DMARC records. Bulk briefing sends must respect Resend's rate limits, so Notifier batches them.
- **Alternatives Rejected:** (a) Amazon SES, which is cheaper at volume but needs more setup and deliverability work; (b) Postmark, which offers similar features without being the maintainer's choice.
- **Security and compliance:** the API key is held in a secrets manager; emails go only to active subscribers; every email carries an unsubscribe and account link.

## ADR-005: Members content precomputed nightly behind an edge access check

- **Context:** members-only content must never reach a non-subscriber, including through direct requests (FR8.4). The site is static, and the maintainer chose a nightly job with an edge check [Q4].
- **Decision:** MembersContentBuilder writes voting histories and forecasts, and BriefingPublisher writes briefings, to a private store that is never part of the public bucket. MembersAccessGate runs at the edge in front of members paths. It verifies the session token and active status and returns no content otherwise.
- **Consequences:** no always-on server and fast pages. Members data is at most a day old, which fits a weekly briefing and daily alerts. The active status must be readable at the edge quickly, either from claims in the token or from a short-cached lookup. A lapsed subscription can keep access for up to the cache lifetime, which NFR Design must keep to minutes.
- **Alternatives Rejected:** (a) an always-on service, which means more running cost and operations for one maintainer; (b) computing in the browser from public data, which can't protect anything.
- **Security and compliance:** protection rests on the private store plus the gate. Tests must request members paths with no token, an expired token and a lapsed account (AC8.4.1–AC8.4.4).

## ADR-006: One owner for derived parliament figures

- **Context:** the new public views (FR5) and members forecasts (FR8.6) use the same derived figures from CIA data.
- **Decision:** ParliamentAnalytics owns every derived figure as pure functions tested against fixtures. Dashboards and MembersContentBuilder both call it.
- **Consequences:** public and members figures can't disagree, and the test fixtures prove each formula (AC5.1.2, AC8.11.3). It adds one more module to keep current with CIA schema changes.
- **Alternatives Rejected:** computing inside each dashboard, the pattern today, which duplicates logic in files of over 1,000 lines.
- **Security and compliance:** none; public data only.

## ADR-007: An orchestrating component for personal data requests

- **Context:** deleting an account must cancel the subscription and delete saved searches (AC8.10.4). If AccountSession called Subscription, it would create a dependency cycle.
- **Decision:** PersonalDataRequests calls AccountSession, Subscription and SavedSearchAlerts in turn, for both export and deletion. It records each request.
- **Consequences:** the graph stays acyclic, and one place proves GDPR export and deletion end to end. A failure partway through needs a retry, which the recorded request makes possible.
- **Alternatives Rejected:** an "account deleted" event that each component reacts to. It's harder to prove complete, and the static site has no event bus.
- **Security and compliance:** deletion is confirmed by the signed-in owner only; the request record keeps no personal data beyond the account ID.

## ADR-008: Interface text quality checks belong to InterfaceI18n

- **Context:** the calm tone (FR7.1), translation completeness (FR7.2) and native checks (FR7.3) need pass/fail checks (AC7.1.1–AC7.2.3).
- **Decision:** InterfaceI18n owns the jargon list, the sentence-case check, key parity, the native-check records per language and the maintainer copy approvals. The build and release checks fail with the offending keys or languages.
- **Consequences:** text quality is enforced by the build, not by memory. A release can't go out with an unchecked language, which depends on the maintainer arranging native speakers.
- **Alternatives Rejected:** a manual checklist, which can't be tested and is easily skipped.
- **Security and compliance:** none.

## Sources

- `requirements.md`, `stories.md`, `architecture.md`, `component-inventory.md`
- `domain-design-questions.md`: [Q1] Supabase Auth, [Q2] Stripe with Stripe Tax, [Q3] Resend, [Q4] nightly job with an edge check, [Q5] €9 a month or €90 a year

## Assumptions & Open Questions

- [assumption] The maintainer takes on tax registration and filing as the seller (ADR-003).
- [assumption] Supabase runs in an EU region with a data processing agreement (ADR-002).
