# Requirements: Persona-led interface redesign (US-0403)

## Intent analysis

The request is a redesign of the whole site's interface around its three audiences, using Anthropic's design skill [desc]. Ideation turned that into one release (`scope-document.md`, `intent-backlog.md`) with these parts:
- the chosen visual direction, A "The Chamber" (`initiative-brief.md`), across every page;
- a less cluttered homepage with a path for each audience (`intent-statement.md`);
- calmer interface texts in 14 languages;
- four new dashboard views;
- a Learn section;
- a paid subscription with a members' area.

Assessment:
- **Type:** enhancement of an existing system (brownfield), plus one new capability, the subscription.
- **Scope:** system-wide.
- **Complexity:** complex, because the subscription brings accounts, payments and protected content to a static site (`architecture.md`: no server, no database).
- **Depth:** Standard.

## Functional requirements

### FR1 Design foundations and page frame (backlog item 1)

- **FR1.1** Every page uses Direction A's design: white ground, ink #15191f, civic blue #1f45b5, Source Serif 4 headings, Public Sans text, square corners and fine rules, as drawn in `ideation/rough-mockups/canvas/`.
- **FR1.2** Colours, type sizes and spacing are defined once as CSS custom properties and used by every page; no page sets its own colours inline.
- **FR1.3** Every page has the same frame: a skip link as the first focusable element, a header with the name, main menu, language picker, theme switch and Subscribe (or the signed-in account link), a `main` landmark and a footer.
- **FR1.4** The main menu has News, Dashboards and Learn, and marks the current section with `aria-current="page"`.
- **FR1.5** A theme switch toggles a dark theme. The choice is remembered on the visitor's device; light is the default when nothing is remembered.
- **FR1.6** The language picker offers all 14 interface languages and keeps today's behaviour: `?lang=`, then the saved choice, then the browser language.
- **FR1.7** In Arabic and Hebrew the whole frame and every page mirror right to left; the name "Riksdagsmonitor" stays left to right.

### FR2 Homepage with audience paths (backlog item 2)

- **FR2.1** The homepage shows, in this order:
  1. a headline about this week's decisions;
  2. the 349 seats drawn as a hemicycle coloured by party, with a seat list carrying the numbers;
  3. "This week in the chamber" with the latest decisions;
  4. a search for votes, members and documents, with links to dashboards and open data;
  5. "How a bill becomes law" linking to Learn;
  6. a subscription band.
- **FR2.2** From the homepage, a citizen reaches an article in at most 2 clicks, a researcher reaches downloadable data in at most 3, and a teacher reaches a lesson in at most 2. The click table is in `wireframes.md`.
- **FR2.3** The hemicycle has a text alternative, and the seat list gives every party's number as text.
- **FR2.4** The homepage sections do not name the audiences.

### FR3 News list and articles (backlog item 3)

- **FR3.1** The news list shows articles newest first. Each row has a date, a kind, a headline and a one-line summary. Readers can filter by kind and search by word or name.
- **FR3.2** The news list shows articles in the chosen interface language when that is English or Swedish.
- **FR3.3** In the other 12 languages the news list shows an empty state. It says that articles are written in English and Swedish, and links to both with their article counts.
- **FR3.4** Article pages use the new frame and article layout: headline, date and kind, summary, body, how each party voted, and a link to a related dashboard.

### FR4 Existing dashboards (backlog item 4)

- **FR4.1** The dashboard hub, the nine existing dashboards and the politician dashboard use the new frame and dashboard layout: a heading that states the finding, a period control, key figures with their change, the main chart with a "What this shows" panel, and a table.
- **FR4.2** Every chart gives its values as text (labels or a table). No information is carried by colour alone.
- **FR4.3** Every dashboard keeps its existing CSV download.
- **FR4.4** When a finding cannot be computed for the chosen period, the heading falls back to a descriptive title, and the dashboard says that the data is missing rather than drawing an empty chart.

### FR5 New dashboard views (backlog item 5)

All four are built from the existing Citizen Intelligence Agency data.

- **FR5.1** How often each party votes with the government, per session and for the whole term.
- **FR5.2** The closest votes of the session, with yes, no and the margin.
- **FR5.3** Attendance by party and by member.
- **FR5.4** Committee workload and output.

Each view follows FR4.1 to FR4.4.

### FR6 Political-intelligence and sitemap pages (backlog item 6)

- **FR6.1** These pages use the new frame and the long-text layout: a heading, a contents list, and sections at the site's text width.

### FR7 Calmer interface texts (backlog item 7)

- **FR7.1** Headings, menu items, page introductions, labels, empty states and error messages are rewritten in a calm, explanatory tone: plain verbs, sentence case, no jargon.
- **FR7.2** Every new or changed interface text exists in all 14 languages.
- **FR7.3** The 13 non-English versions are drafted by AI. A native speaker checks each language before release, and the check is recorded per language.

### FR8 Subscription and members' area (backlog item 8)

- **FR8.1** A Subscribe page compares free and subscriber features and offers a monthly and a yearly plan.
- **FR8.2** Anyone worldwide can subscribe. Payment happens on the payment provider's page, and the site never receives card details.
- **FR8.3** After paying, the subscriber comes back to the site signed in, and the members' area opens.
- **FR8.4** Members-only content is never served to anyone who is not a signed-in subscriber with an active subscription. That includes direct requests for its addresses and files.
- **FR8.5** When signed in, the header replaces Subscribe with the account link, and the menu shows "Members' area".
- **FR8.6** The members' area shows:
  - the weekly briefing;
  - committee forecasts;
  - full voting histories for every member, for the whole term;
  - saved searches and alerts.
- **FR8.7** The weekly briefing is published in the members' area and sent by email to every active subscriber.
- **FR8.8** A subscriber can see their plan and renewal date, change plan, and cancel. After cancelling, access lasts until the end of the period they paid for.
- **FR8.9** Error and edge cases each show a plain message with the next step:
  - a failed or cancelled payment;
  - an expired subscription;
  - a failed sign-in;
  - an email that is already subscribed.
- **FR8.10** Everything that is free today stays free, including news, dashboards and open data downloads.

### FR9 Learn section (backlog item 9)

- **FR9.1** Learn lists numbered lessons. Each one gives a title, a one-line summary and a reading time.
- **FR9.2** Each lesson explains one part of how parliament works using real votes from this term. It links to the dashboard or article it uses, and ends with discussion questions.
- **FR9.3** The release includes at least five lessons:
  1. who the 349 members are;
  2. how a bill becomes law;
  3. what a committee does;
  4. how a government is formed;
  5. reading the data yourself.
- **FR9.4** Lessons are written in English and Swedish. Learn's menus and buttons follow all 14 interface languages, and the other 12 languages show the same kind of empty state as News (FR3.3).

## Non-functional requirements

- **NFR1 Accessibility:** every page meets WCAG 2.1 AA. Text contrast is at least 4.5:1 and interface borders at least 3:1, as in the contrast table in `wireframes.md`. Every link, button and field shows a visible focus outline. Touch targets are at least 44 px. The automated accessibility tests pass.
- **NFR2 Performance:** every redesigned page scores at least 90 for Lighthouse performance and at least 90 for accessibility on mobile, and stays within `budget.json`.
- **NFR3 Responsive:** every page works from 360 px to 1440 px wide with no sideways scrolling. Tables scroll inside their own box, and side panels stack below 600 px.
- **NFR4 Languages:** all 14 interface languages work on every page, Arabic and Hebrew right to left, and long labels (German, Finnish) wrap without overlapping.
- **NFR5 Security of members' content:** FR8.4 holds against direct requests. Sign-in sessions expire, and a sign-out ends the session.
- **NFR6 Payment and personal data:** card data is handled only by the payment provider. The site stores only what it needs for an account (email, plan, status). Personal data handling follows GDPR, and a privacy page explains it.
- **NFR7 Taxes and currency:** prices and sales tax are correct for a subscriber anywhere in the world, handled by the payment provider.
- **NFR8 Reliability:** if the account or payment service is down, the free site keeps working, and Subscribe shows a message saying that sign-up is temporarily unavailable.
- **NFR9 Observability:** the subscription has at least one health signal (sign-up and sign-in success) and one error-rate signal. Failed payments and failed briefing emails are logged.
- **NFR10 Testability:** each FR has an automated test written first (TDD), using Vitest for logic and Cypress for user-visible behaviour, and the coverage floor of 80/80/70/70 holds. The three-click paths in FR2.2 have Cypress tests.
- **NFR11 Change governance:** the work is classified under the Hack23 change rules. AI-written code is reviewed by the maintainer and carries a DCO sign-off.

## Constraints

- The site is static files on S3 behind CloudFront. Today it has no server, database, accounts or payments (`architecture.md`, `business-overview.md`).
- There is no infrastructure-as-code in the repository, and AWS access is only through the GitHub OIDC role.
- Production deploys and releases are dispatched by the maintainer only.
- No CSS framework is used. Semantic HTML, mobile first, no inline styles (team code style; `code-structure.md`).
- The data comes only from the existing Riksdagen and Citizen Intelligence Agency sources; there is no new data source.
- Everything ships in one release.

## Assumptions

- [assumption] Accounts, sign-in and payments use outside providers rather than being built from scratch; Domain Design chooses them. Reason: no backend exists today, and worldwide tax handling (NFR7) is what payment providers offer.
- [assumption] Meeting FR8.4 needs something that checks sign-in before serving members' content, such as an edge function or a small service. Domain Design decides which. Reason: static files alone cannot keep a file from someone who knows its address.
- [assumption] The native-speaker checks for 12 languages (FR7.3) are arranged by the maintainer. Reason: the stakeholder map names no translators.
- [assumption] The briefing is written by the maintainer or an agent each week; this release builds the place to publish it and the email, not the writing process.

## Out of scope

- New data sources beyond Riksdagen and the Citizen Intelligence Agency.
- Articles and lessons in languages other than English and Swedish.
- Restarting the paused agentic newsroom.
- A staging environment (a team gap tracked separately).

## Open questions

- Which providers for accounts, payments and email, and how members' content is protected at the edge (Domain Design).
- Prices for the monthly and yearly plans (marked [YOUR PRICE] on the canvas).

## Sources

- Initial description: UI redesign (US-0403) with personas and the Anthropic design skill [desc]
- `intent-statement.md`: problem, audiences, success measures
- `scope-document.md` and `intent-backlog.md`: items 1–9, one release
- `initiative-brief.md` and `wireframes.md`: Direction A, page frames, contrast, clicks
- `business-overview.md`, `architecture.md`, `code-structure.md`: static site, no backend, code conventions
- `requirements-analysis-questions.md`: strict protection [Q1], worldwide [Q2], briefing by email and in the members' area [Q3], four new views [Q4], AI translation with native check [Q5], Lighthouse 90 on mobile [Q6]

## Assumptions & Open Questions

- [assumption] The four assumptions above stand until Domain Design.
- Providers and prices remain open, as listed under Open questions.
