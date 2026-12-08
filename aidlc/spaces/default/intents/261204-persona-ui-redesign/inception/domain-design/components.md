# Components: Persona-led interface redesign (US-0403)

The building blocks to write code for. Deployment grouping is decided in Units Generation. Existing components keep their names from `component-inventory.md`; CiaDataAccess is the existing CIA Data Library.

```yaml
components:
- name: DesignSystem
  summary: Direction A design tokens, base styles and the light and dark themes.
  behaviour: >-
    Defines every colour, type size, spacing and focus style once as CSS custom properties; light theme
    is the default when nothing is saved; dark theme meets the same 4.5:1 text and 3:1 border contrast;
    focus outlines visible on every interactive element; touch targets at least 44 px; no inline colours
    anywhere.
  responsibilities:
  - Design tokens (colour, type, spacing)
  - Light and dark themes and the saved theme choice
  - Base layout primitives for article, dashboard and long-text pages
  depends_on: []
  dependents:
  - component: SiteFrame
    interaction: tokens and themes
  - component: DashboardFramework
    interaction: tokens
  external_dependencies: []
  entities:
  - name: ThemePreference
    identifier: storageKey
    attributes:
    - theme
- name: InterfaceI18n
  summary: Interface text in 14 languages, language choice, right-to-left handling and text quality checks.
  behaviour: >-
    Resolves the language from ?lang=, then the saved choice, then the browser language, falling back
    to English; sets document direction right to left for Arabic and Hebrew; fails the build when any
    key is missing in a language, when an English or Swedish text contains a listed jargon term or a heading
    is not sentence case, when a language has no recorded native check, or when a changed English or Swedish
    text has no recorded maintainer approval.
  responsibilities:
  - Translation resources and key parity
  - Language detection and saved language
  - RTL direction
  - Jargon list, sentence-case check, native-check and copy-approval records
  depends_on: []
  dependents:
  - component: SiteFrame
    interaction: labels and language
  - component: DashboardFramework
    interaction: labels
  - component: NewsCatalogue
    interaction: labels and language
  - component: LearnSection
    interaction: labels
  external_dependencies: []
  entities:
  - name: TranslationKey
    identifier: key
    attributes:
    - language
    - text
  - name: LanguagePreference
    identifier: storageKey
    attributes:
    - language
  - name: LanguageCheckRecord
    identifier: language
    attributes:
    - checkedBy
    - checkedOn
    - keysVersion
  - name: CopyApproval
    identifier: key
    attributes:
    - textHash
    - approvedOn
  - name: JargonTerm
    identifier: term
    attributes:
    - reason
- name: CiaDataAccess
  summary: 'Existing CIA data library: loads, validates and caches the CIA CSV exports (unchanged boundary).'
  behaviour: >-
    Existing behaviour kept: same-origin CSVs with GitHub raw fallback, contract validation, retry and
    cache. Exposes members, parties, votes, committees, committee matters and documents to the other components.
  responsibilities:
  - CSV loading and validation
  - Typed access to parliament data
  depends_on: []
  dependents:
  - component: ParliamentAnalytics
    interaction: read votes, members, committees
  - component: SiteSearch
    interaction: source records
  - component: DashboardFramework
    interaction: load data
  - component: Dashboards
    interaction: raw panels
  - component: HomePage
    interaction: seats and decisions
  - component: MembersContentBuilder
    interaction: votes and members
  external_dependencies: []
  entities:
  - name: Party
    identifier: partyCode
    attributes:
    - name
    - seats
  - name: Member
    identifier: memberId
    attributes:
    - name
    - partyCode
    - seatStatus
    - firstVoteDate
    references:
    - entity: Party
      owned_by: CiaDataAccess
      relationship: each Member belongs to one Party
  - name: Vote
    identifier: voteId
    attributes:
    - date
    - matter
    - 'yes'
    - 'no'
    - abstain
    - absent
    - partyBreakdown
  - name: Committee
    identifier: committeeCode
    attributes:
    - name
  - name: CommitteeMatter
    identifier: matterId
    attributes:
    - committeeCode
    - receivedOn
    - reportedOn
    references:
    - entity: Committee
      owned_by: CiaDataAccess
      relationship: each matter is handled by one Committee
  - name: Document
    identifier: documentId
    attributes:
    - title
    - type
    - publishedOn
- name: OpsSignals
  summary: Health and error signals for the subscription services.
  behaviour: >-
    Records sign-up, sign-in, payment and email outcomes; computes success and error rates; raises an
    alert when the error rate goes above the threshold set in NFR Design; never records card data or email
    bodies.
  responsibilities:
  - Health signal (sign-up and sign-in success)
  - Error-rate signal
  - Logging of failed payments and failed emails
  depends_on: []
  dependents:
  - component: AccountSession
    interaction: report sign-in outcomes
  - component: Subscription
    interaction: report payment outcomes
  - component: Notifier
    interaction: report email outcomes
  external_dependencies: []
  entities:
  - name: SignalEvent
    identifier: eventId
    attributes:
    - kind
    - outcome
    - at
- name: AccountSession
  summary: Accounts, sign-in, sessions and sign-out, using Supabase Auth.
  behaviour: >-
    Signs a subscriber in by email (Supabase Auth); sessions expire after 30 days without use and end
    on sign-out; issues the session token the access gate verifies; shows plain messages for failed sign-in;
    stores only the account email.
  responsibilities:
  - Sign-in and sign-out
  - Session lifetime
  - Account record (email only)
  depends_on:
  - component: OpsSignals
    interaction: report sign-in outcomes
    style: async
  dependents:
  - component: SiteFrame
    interaction: signed-in state
  - component: Subscription
    interaction: link subscription to the signed-in account
  - component: MembersAccessGate
    interaction: verify session token
  - component: SavedSearchAlerts
    interaction: owner of the search
  - component: BriefingPublisher
    interaction: subscriber emails
  - component: PersonalDataRequests
    interaction: account data and deletion
  external_dependencies:
  - name: Supabase Auth
    kind: third-party-api
    purpose: identity, sign-in and session tokens
  - name: Supabase Postgres
    kind: database
    purpose: account record
  entities:
  - name: Account
    identifier: accountId
    attributes:
    - email
    - createdAt
  - name: Session
    identifier: sessionId
    attributes:
    - accountId
    - lastActiveAt
    - expiresAt
    references:
    - entity: Account
      owned_by: AccountSession
      relationship: each Session belongs to one Account
- name: SiteFrame
  summary: >-
    The shared page frame: skip link, header, main menu, language picker, theme switch, Subscribe or account
    link, footer.
  behaviour: >-
    Rendered on every page; marks the current section with aria-current; shows Subscribe when signed out
    and the account link plus "Members' area" when signed in; the free site keeps working when the account
    service is down (frame falls back to the signed-out state).
  responsibilities:
  - Header, menu and footer
  - Language picker and theme switch
  - Signed-in state in the header
  depends_on:
  - component: DesignSystem
    interaction: tokens and themes
    style: sync
  - component: InterfaceI18n
    interaction: labels and language
    style: sync
  - component: AccountSession
    interaction: signed-in state
    style: sync
  dependents:
  - component: NewsCatalogue
    interaction: page frame
  - component: HomePage
    interaction: page frame
  - component: ContentPages
    interaction: page frame
  - component: LearnSection
    interaction: page frame
  - component: Subscription
    interaction: page frame
  - component: MembersArea
    interaction: page frame
  external_dependencies: []
  entities: []
- name: ParliamentAnalytics
  summary: Derived figures shared by public dashboards and the members area.
  behaviour: >-
    Computes, from CIA data only: each party's share of votes with the government per session and term;
    the closest votes by margin; attendance by party and member (no recorded votes means "no data", not
    0%); committee workload (received and reported matters per period); committee forecasts from each
    committee's median handling time this term, or "too little data" with fewer than five reported matters.
    Pure functions, unit-tested against fixtures.
  responsibilities:
  - Government alignment, close votes, attendance, committee workload
  - Committee forecasts
  depends_on:
  - component: CiaDataAccess
    interaction: read votes, members, committees
    style: sync
  dependents:
  - component: Dashboards
    interaction: derived figures
  - component: MembersContentBuilder
    interaction: forecasts
  external_dependencies: []
  entities:
  - name: GovernmentAlignment
    identifier: partyCode+period
    attributes:
    - share
    - votesCounted
    references:
    - entity: Party
      owned_by: CiaDataAccess
      relationship: one row per Party and period
  - name: CloseVote
    identifier: voteId
    attributes:
    - margin
    - rank
    references:
    - entity: Vote
      owned_by: CiaDataAccess
      relationship: each CloseVote is one Vote
  - name: AttendanceRecord
    identifier: memberId+period
    attributes:
    - percentage
    - votesCounted
    references:
    - entity: Member
      owned_by: CiaDataAccess
      relationship: one row per Member and period
  - name: CommitteeWorkload
    identifier: committeeCode+period
    attributes:
    - received
    - reported
    references:
    - entity: Committee
      owned_by: CiaDataAccess
      relationship: one row per Committee and period
  - name: CommitteeForecast
    identifier: matterId
    attributes:
    - expectedWeek
    - medianDays
    - basis
    references:
    - entity: CommitteeMatter
      owned_by: CiaDataAccess
      relationship: one forecast per open matter
- name: SiteSearch
  summary: Search across votes, members and documents.
  behaviour: >-
    Builds a search index at build time from CIA data; returns members, votes and documents matching a
    name, title or number; says when nothing matched and links to dashboards and open data; the same matching
    is reused for saved-search alerts.
  responsibilities:
  - Search index
  - Query matching
  depends_on:
  - component: CiaDataAccess
    interaction: source records
    style: sync
  dependents:
  - component: HomePage
    interaction: search box
  - component: SavedSearchAlerts
    interaction: matching
  external_dependencies: []
  entities:
  - name: SearchIndexEntry
    identifier: entryId
    attributes:
    - kind
    - title
    - url
    - terms
    - publishedOn
- name: DashboardFramework
  summary: The common dashboard layout and behaviour.
  behaviour: >-
    Every dashboard shows a finding heading, a period control, key figures with change, the main chart
    with "What this shows", and a table; every value is also text; series are distinguishable without
    colour; the CSV download is free; with no data for a period the heading falls back to a descriptive
    title and a missing-data message replaces the chart; a load failure says so and offers to retry.
  responsibilities:
  - Dashboard layout
  - Accessible charts and tables
  - CSV download
  - Missing-data and error states
  depends_on:
  - component: DesignSystem
    interaction: tokens
    style: sync
  - component: InterfaceI18n
    interaction: labels
    style: sync
  - component: CiaDataAccess
    interaction: load data
    style: sync
  dependents:
  - component: Dashboards
    interaction: layout and states
  external_dependencies: []
  entities: []
- name: Dashboards
  summary: The hub, the nine existing dashboards, the politician dashboard and the four new views.
  behaviour: >-
    Each view supplies its finding, figures, chart and table to the framework; the four new views take
    their figures from ParliamentAnalytics; all are free to use.
  responsibilities:
  - Existing dashboards moved onto the framework
  - 'New views: votes with government, closest votes, attendance, committee workload'
  depends_on:
  - component: DashboardFramework
    interaction: layout and states
    style: sync
  - component: ParliamentAnalytics
    interaction: derived figures
    style: sync
  - component: CiaDataAccess
    interaction: raw panels
    style: sync
  dependents: []
  external_dependencies: []
  entities:
  - name: DashboardView
    identifier: viewId
    attributes:
    - findingTemplate
    - csvPath
    - period
- name: NewsCatalogue
  summary: The news list and article pages.
  behaviour: >-
    Lists articles in English or Swedish, newest first, with filter by kind and search; in the 12 other
    languages shows an empty state with links and counts; an English or Swedish article opened in another
    interface language shows a note in that language; article pages show each party's yes, no and abstain
    counts as text.
  responsibilities:
  - News list, filter and search
  - Empty state for other languages
  - Article layout
  depends_on:
  - component: SiteFrame
    interaction: page frame
    style: sync
  - component: InterfaceI18n
    interaction: labels and language
    style: sync
  dependents:
  - component: HomePage
    interaction: latest articles
  external_dependencies: []
  entities:
  - name: Article
    identifier: slug
    attributes:
    - language
    - date
    - kind
    - headline
    - summary
    - body
    references:
    - entity: Vote
      owned_by: CiaDataAccess
      relationship: an Article may report one or more Votes
- name: HomePage
  summary: The homepage and its sections.
  behaviour: >-
    Shows, in order: a headline on this week's decisions, the hemicycle with a seat list (vacant seats
    shown) and text alternative, "This week in the chamber" (falls back to the most recent decisions in
    a recess), search with links to dashboards and open data, "How a bill becomes law", and the subscription
    band; sections never name audiences; paths reach an article in 2 clicks, data in 3, a lesson in 2.
  responsibilities:
  - Homepage sections
  - Hemicycle
  - Audience paths
  depends_on:
  - component: SiteFrame
    interaction: page frame
    style: sync
  - component: NewsCatalogue
    interaction: latest articles
    style: sync
  - component: SiteSearch
    interaction: search box
    style: sync
  - component: CiaDataAccess
    interaction: seats and decisions
    style: sync
  dependents: []
  external_dependencies: []
  entities: []
- name: ContentPages
  summary: 'Long-text pages: political-intelligence pages, sitemap and the privacy page.'
  behaviour: >-
    Heading, contents list linking each section, text width limit; the privacy page says what is stored
    (email, plan, status, saved searches), why and for how long.
  responsibilities:
  - Long-text layout
  - Privacy page
  depends_on:
  - component: SiteFrame
    interaction: page frame
    style: sync
  dependents: []
  external_dependencies: []
  entities: []
- name: LearnSection
  summary: Lessons on how parliament works.
  behaviour: >-
    Lists at least five numbered lessons in English and Swedish with title, summary and reading time;
    each lesson refers to at least one real vote of this term, links to its dashboard or article, and
    ends with discussion questions; other languages show an empty state.
  responsibilities:
  - Lesson list
  - Lesson pages
  - Empty state for other languages
  depends_on:
  - component: SiteFrame
    interaction: page frame
    style: sync
  - component: InterfaceI18n
    interaction: labels
    style: sync
  dependents: []
  external_dependencies: []
  entities:
  - name: Lesson
    identifier: lessonNumber+language
    attributes:
    - title
    - summary
    - readingMinutes
    - body
    - discussionQuestions
    - sourceLinks
    references:
    - entity: Vote
      owned_by: CiaDataAccess
      relationship: each Lesson refers to at least one Vote
- name: Subscription
  summary: Plans, checkout, worldwide tax, subscription status and plan management, using Stripe.
  behaviour: >-
    Subscribe page compares free and subscriber features; plans are €9 a month and €90 a year; checkout
    and card handling happen only on Stripe; Stripe Tax calculates tax by country; status is updated from
    Stripe webhooks; returning before confirmation shows "payment being confirmed"; cancelling keeps access
    to the end of the paid period; a lapsed subscription is inactive; when Stripe or Supabase is down,
    Subscribe says sign-up is temporarily unavailable.
  responsibilities:
  - Subscribe page and plans
  - Checkout and webhooks
  - Subscription status
  - Change plan and cancel
  depends_on:
  - component: SiteFrame
    interaction: page frame
    style: sync
  - component: AccountSession
    interaction: link subscription to the signed-in account
    style: sync
  - component: OpsSignals
    interaction: report payment outcomes
    style: async
  dependents:
  - component: MembersAccessGate
    interaction: check active status
  - component: SavedSearchAlerts
    interaction: only active subscribers
  - component: BriefingPublisher
    interaction: active subscribers
  - component: PersonalDataRequests
    interaction: status and cancellation
  external_dependencies:
  - name: Stripe Billing and Stripe Tax
    kind: third-party-api
    purpose: checkout, recurring billing, tax, customer portal
  - name: Supabase Postgres
    kind: database
    purpose: subscription status
  entities:
  - name: Plan
    identifier: planId
    attributes:
    - interval
    - priceEur
  - name: Subscription
    identifier: subscriptionId
    attributes:
    - accountId
    - planId
    - status
    - currentPeriodEnd
    - cancelAtPeriodEnd
    - stripeCustomerId
    references:
    - entity: Account
      owned_by: AccountSession
      relationship: each Subscription belongs to one Account
- name: MembersAccessGate
  summary: The check in front of members-only files.
  behaviour: >-
    For every request to a members-only path, verifies the session token and that the account has an active
    subscription; otherwise returns no content and sends the visitor to sign in, subscribe or renew; nothing
    members-only is ever in the public bucket.
  responsibilities:
  - Access decision for members-only content
  depends_on:
  - component: AccountSession
    interaction: verify session token
    style: sync
  - component: Subscription
    interaction: check active status
    style: sync
  dependents:
  - component: MembersArea
    interaction: load members-only files
  external_dependencies:
  - name: CloudFront edge function
    kind: other
    purpose: run the check before serving
  - name: Private object store
    kind: object-store
    purpose: members-only files
  entities: []
- name: Notifier
  summary: Sends email through Resend.
  behaviour: >-
    Sends briefing and alert emails from templates in the repo in the subscriber's language; logs every
    failure with recipient and reason; never sends to an inactive subscriber (callers pass only active
    ones).
  responsibilities:
  - Email templates and sending
  - Delivery logging
  depends_on:
  - component: OpsSignals
    interaction: report email outcomes
    style: async
  dependents:
  - component: SavedSearchAlerts
    interaction: send digests
  - component: BriefingPublisher
    interaction: send emails
  external_dependencies:
  - name: Resend
    kind: third-party-api
    purpose: email delivery
  entities:
  - name: EmailDelivery
    identifier: deliveryId
    attributes:
    - recipient
    - template
    - status
    - error
    - sentAt
- name: SavedSearchAlerts
  summary: Saved searches and their daily email alerts.
  behaviour: >-
    A signed-in subscriber saves a search; a nightly job matches new votes and documents with SiteSearch
    and sends one email per saved search per day, at most 24 hours after publication, marking new items
    in the members area; nothing is sent for deleted searches or lapsed subscriptions.
  responsibilities:
  - Saved searches
  - Nightly matching and digests
  depends_on:
  - component: AccountSession
    interaction: owner of the search
    style: sync
  - component: Subscription
    interaction: only active subscribers
    style: sync
  - component: SiteSearch
    interaction: matching
    style: sync
  - component: Notifier
    interaction: send digests
    style: async
  dependents:
  - component: MembersArea
    interaction: manage saved searches
  - component: PersonalDataRequests
    interaction: saved searches and deletion
  external_dependencies:
  - name: Supabase Postgres
    kind: database
    purpose: saved searches and digests
  entities:
  - name: SavedSearch
    identifier: savedSearchId
    attributes:
    - accountId
    - query
    - createdAt
    - lastMatchedAt
    references:
    - entity: Account
      owned_by: AccountSession
      relationship: each SavedSearch belongs to one Account
  - name: AlertDigest
    identifier: digestId
    attributes:
    - savedSearchId
    - day
    - itemIds
    - sentAt
    references:
    - entity: SavedSearch
      owned_by: SavedSearchAlerts
      relationship: one digest per SavedSearch per day
- name: MembersContentBuilder
  summary: Nightly job that builds members-only files.
  behaviour: >-
    Builds full voting histories for every member for the whole term (starting at a mid-term member's
    first vote) and committee forecasts, and writes them to the private store.
  responsibilities:
  - Full voting histories
  - Forecast files
  depends_on:
  - component: ParliamentAnalytics
    interaction: forecasts
    style: sync
  - component: CiaDataAccess
    interaction: votes and members
    style: sync
  dependents: []
  external_dependencies:
  - name: Private object store
    kind: object-store
    purpose: members-only files
  entities:
  - name: MemberVotingHistory
    identifier: memberId
    attributes:
    - votes
    - firstVoteDate
    - builtAt
    references:
    - entity: Member
      owned_by: CiaDataAccess
      relationship: one history per Member
- name: BriefingPublisher
  summary: Publishes the weekly briefing.
  behaviour: >-
    Takes a briefing the maintainer has written, publishes it to the members area, and sends it by email
    to every subscriber active at publishing time.
  responsibilities:
  - Publish briefing
  - Send briefing email
  depends_on:
  - component: Subscription
    interaction: active subscribers
    style: sync
  - component: AccountSession
    interaction: subscriber emails
    style: sync
  - component: Notifier
    interaction: send emails
    style: async
  dependents: []
  external_dependencies:
  - name: Private object store
    kind: object-store
    purpose: published briefings
  entities:
  - name: BriefingIssue
    identifier: issueId
    attributes:
    - weekOf
    - title
    - body
    - publishedAt
- name: MembersArea
  summary: The members-area pages in the browser.
  behaviour: >-
    Shows the weekly briefing, committee forecasts, full voting histories and saved searches, loading
    each through the access gate; shows a plain message with the next step when access is refused.
  responsibilities:
  - Members-area pages
  depends_on:
  - component: SiteFrame
    interaction: page frame
    style: sync
  - component: MembersAccessGate
    interaction: load members-only files
    style: sync
  - component: SavedSearchAlerts
    interaction: manage saved searches
    style: sync
  dependents: []
  external_dependencies: []
  entities: []
- name: PersonalDataRequests
  summary: Download-my-data and delete-my-account.
  behaviour: >-
    Download gives a file with the account email, plan, status and saved searches; delete cancels the
    subscription, deletes saved searches and the account, then signs the person out.
  responsibilities:
  - Data export
  - Account deletion
  depends_on:
  - component: AccountSession
    interaction: account data and deletion
    style: sync
  - component: Subscription
    interaction: status and cancellation
    style: sync
  - component: SavedSearchAlerts
    interaction: saved searches and deletion
    style: sync
  dependents: []
  external_dependencies: []
  entities:
  - name: DataRequest
    identifier: requestId
    attributes:
    - accountId
    - kind
    - status
    - completedAt
    references:
    - entity: Account
      owned_by: AccountSession
      relationship: each DataRequest is for one Account
```

## Component Diagram

```mermaid
graph LR
  AccountSession -->|report sign-in outcomes| OpsSignals
  SiteFrame -->|tokens and themes| DesignSystem
  SiteFrame -->|labels and language| InterfaceI18n
  SiteFrame -->|signed-in state| AccountSession
  ParliamentAnalytics -->|read votes, members, committees| CiaDataAccess
  SiteSearch -->|source records| CiaDataAccess
  DashboardFramework -->|tokens| DesignSystem
  DashboardFramework -->|labels| InterfaceI18n
  DashboardFramework -->|load data| CiaDataAccess
  Dashboards -->|layout and states| DashboardFramework
  Dashboards -->|derived figures| ParliamentAnalytics
  Dashboards -->|raw panels| CiaDataAccess
  NewsCatalogue -->|page frame| SiteFrame
  NewsCatalogue -->|labels and language| InterfaceI18n
  HomePage -->|page frame| SiteFrame
  HomePage -->|latest articles| NewsCatalogue
  HomePage -->|search box| SiteSearch
  HomePage -->|seats and decisions| CiaDataAccess
  ContentPages -->|page frame| SiteFrame
  LearnSection -->|page frame| SiteFrame
  LearnSection -->|labels| InterfaceI18n
  Subscription -->|page frame| SiteFrame
  Subscription -->|link subscription to the signed-in account| AccountSession
  Subscription -->|report payment outcomes| OpsSignals
  MembersAccessGate -->|verify session token| AccountSession
  MembersAccessGate -->|check active status| Subscription
  Notifier -->|report email outcomes| OpsSignals
  SavedSearchAlerts -->|owner of the search| AccountSession
  SavedSearchAlerts -->|only active subscribers| Subscription
  SavedSearchAlerts -->|matching| SiteSearch
  SavedSearchAlerts -->|send digests| Notifier
  MembersContentBuilder -->|forecasts| ParliamentAnalytics
  MembersContentBuilder -->|votes and members| CiaDataAccess
  BriefingPublisher -->|active subscribers| Subscription
  BriefingPublisher -->|subscriber emails| AccountSession
  BriefingPublisher -->|send emails| Notifier
  MembersArea -->|page frame| SiteFrame
  MembersArea -->|load members-only files| MembersAccessGate
  MembersArea -->|manage saved searches| SavedSearchAlerts
  PersonalDataRequests -->|account data and deletion| AccountSession
  PersonalDataRequests -->|status and cancellation| Subscription
  PersonalDataRequests -->|saved searches and deletion| SavedSearchAlerts
```

Text fallback: each arrow means "calls"; the full list is in the Component Summary table.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| DesignSystem | Direction A design tokens, base styles and the light and dark themes. | — | SiteFrame, DashboardFramework | ThemePreference |
| InterfaceI18n | Interface text in 14 languages, language choice, right-to-left handling and text quality checks. | — | SiteFrame, DashboardFramework, NewsCatalogue, LearnSection | TranslationKey, LanguagePreference, LanguageCheckRecord, CopyApproval, JargonTerm |
| CiaDataAccess | Existing CIA data library: loads, validates and caches the CIA CSV exports (unchanged boundary). | — | ParliamentAnalytics, SiteSearch, DashboardFramework, Dashboards, HomePage, MembersContentBuilder | Party, Member, Vote, Committee, CommitteeMatter, Document |
| OpsSignals | Health and error signals for the subscription services. | — | AccountSession, Subscription, Notifier | SignalEvent |
| AccountSession | Accounts, sign-in, sessions and sign-out, using Supabase Auth. | OpsSignals | SiteFrame, Subscription, MembersAccessGate, SavedSearchAlerts, BriefingPublisher, PersonalDataRequests | Account, Session |
| SiteFrame | The shared page frame: skip link, header, main menu, language picker, theme switch, Subscribe or account link, footer. | DesignSystem, InterfaceI18n, AccountSession | NewsCatalogue, HomePage, ContentPages, LearnSection, Subscription, MembersArea | — |
| ParliamentAnalytics | Derived figures shared by public dashboards and the members area. | CiaDataAccess | Dashboards, MembersContentBuilder | GovernmentAlignment, CloseVote, AttendanceRecord, CommitteeWorkload, CommitteeForecast |
| SiteSearch | Search across votes, members and documents. | CiaDataAccess | HomePage, SavedSearchAlerts | SearchIndexEntry |
| DashboardFramework | The common dashboard layout and behaviour. | DesignSystem, InterfaceI18n, CiaDataAccess | Dashboards | — |
| Dashboards | The hub, the nine existing dashboards, the politician dashboard and the four new views. | DashboardFramework, ParliamentAnalytics, CiaDataAccess | — | DashboardView |
| NewsCatalogue | The news list and article pages. | SiteFrame, InterfaceI18n | HomePage | Article |
| HomePage | The homepage and its sections. | SiteFrame, NewsCatalogue, SiteSearch, CiaDataAccess | — | — |
| ContentPages | Long-text pages: political-intelligence pages, sitemap and the privacy page. | SiteFrame | — | — |
| LearnSection | Lessons on how parliament works. | SiteFrame, InterfaceI18n | — | Lesson |
| Subscription | Plans, checkout, worldwide tax, subscription status and plan management, using Stripe. | SiteFrame, AccountSession, OpsSignals | MembersAccessGate, SavedSearchAlerts, BriefingPublisher, PersonalDataRequests | Plan, Subscription |
| MembersAccessGate | The check in front of members-only files. | AccountSession, Subscription | MembersArea | — |
| Notifier | Sends email through Resend. | OpsSignals | SavedSearchAlerts, BriefingPublisher | EmailDelivery |
| SavedSearchAlerts | Saved searches and their daily email alerts. | AccountSession, Subscription, SiteSearch, Notifier | MembersArea, PersonalDataRequests | SavedSearch, AlertDigest |
| MembersContentBuilder | Nightly job that builds members-only files. | ParliamentAnalytics, CiaDataAccess | — | MemberVotingHistory |
| BriefingPublisher | Publishes the weekly briefing. | Subscription, AccountSession, Notifier | — | BriefingIssue |
| MembersArea | The members-area pages in the browser. | SiteFrame, MembersAccessGate, SavedSearchAlerts | — | — |
| PersonalDataRequests | Download-my-data and delete-my-account. | AccountSession, Subscription, SavedSearchAlerts | — | DataRequest |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| ThemePreference | DesignSystem | storageKey | theme | — |
| TranslationKey | InterfaceI18n | key | language, text | — |
| LanguagePreference | InterfaceI18n | storageKey | language | — |
| LanguageCheckRecord | InterfaceI18n | language | checkedBy, checkedOn, keysVersion | — |
| CopyApproval | InterfaceI18n | key | textHash, approvedOn | — |
| JargonTerm | InterfaceI18n | term | reason | — |
| Party | CiaDataAccess | partyCode | name, seats | — |
| Member | CiaDataAccess | memberId | name, partyCode, seatStatus, firstVoteDate | Party (CiaDataAccess) |
| Vote | CiaDataAccess | voteId | date, matter, yes, no, abstain, absent, partyBreakdown | — |
| Committee | CiaDataAccess | committeeCode | name | — |
| CommitteeMatter | CiaDataAccess | matterId | committeeCode, receivedOn, reportedOn | Committee (CiaDataAccess) |
| Document | CiaDataAccess | documentId | title, type, publishedOn | — |
| SignalEvent | OpsSignals | eventId | kind, outcome, at | — |
| Account | AccountSession | accountId | email, createdAt | — |
| Session | AccountSession | sessionId | accountId, lastActiveAt, expiresAt | Account (AccountSession) |
| GovernmentAlignment | ParliamentAnalytics | partyCode+period | share, votesCounted | Party (CiaDataAccess) |
| CloseVote | ParliamentAnalytics | voteId | margin, rank | Vote (CiaDataAccess) |
| AttendanceRecord | ParliamentAnalytics | memberId+period | percentage, votesCounted | Member (CiaDataAccess) |
| CommitteeWorkload | ParliamentAnalytics | committeeCode+period | received, reported | Committee (CiaDataAccess) |
| CommitteeForecast | ParliamentAnalytics | matterId | expectedWeek, medianDays, basis | CommitteeMatter (CiaDataAccess) |
| SearchIndexEntry | SiteSearch | entryId | kind, title, url, terms, publishedOn | — |
| DashboardView | Dashboards | viewId | findingTemplate, csvPath, period | — |
| Article | NewsCatalogue | slug | language, date, kind, headline, summary, body | Vote (CiaDataAccess) |
| Lesson | LearnSection | lessonNumber+language | title, summary, readingMinutes, body, discussionQuestions, sourceLinks | Vote (CiaDataAccess) |
| Plan | Subscription | planId | interval, priceEur | — |
| Subscription | Subscription | subscriptionId | accountId, planId, status, currentPeriodEnd, cancelAtPeriodEnd, stripeCustomerId | Account (AccountSession) |
| EmailDelivery | Notifier | deliveryId | recipient, template, status, error, sentAt | — |
| SavedSearch | SavedSearchAlerts | savedSearchId | accountId, query, createdAt, lastMatchedAt | Account (AccountSession) |
| AlertDigest | SavedSearchAlerts | digestId | savedSearchId, day, itemIds, sentAt | SavedSearch (SavedSearchAlerts) |
| MemberVotingHistory | MembersContentBuilder | memberId | votes, firstVoteDate, builtAt | Member (CiaDataAccess) |
| BriefingIssue | BriefingPublisher | issueId | weekOf, title, body, publishedAt | — |
| DataRequest | PersonalDataRequests | requestId | accountId, kind, status, completedAt | Account (AccountSession) |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| AccountSession | Supabase Auth | third-party-api | identity, sign-in and session tokens |
| AccountSession | Supabase Postgres | database | account record |
| Subscription | Stripe Billing and Stripe Tax | third-party-api | checkout, recurring billing, tax, customer portal |
| Subscription | Supabase Postgres | database | subscription status |
| MembersAccessGate | CloudFront edge function | other | run the check before serving |
| MembersAccessGate | Private object store | object-store | members-only files |
| Notifier | Resend | third-party-api | email delivery |
| SavedSearchAlerts | Supabase Postgres | database | saved searches and digests |
| MembersContentBuilder | Private object store | object-store | members-only files |
| BriefingPublisher | Private object store | object-store | published briefings |

## Rationale

| Component | Why it is a separate building block |
|---|---|
| DesignSystem | Distinct concern and change rate: visual tokens change with the design, not with pages. |
| InterfaceI18n | Owns all interface text and its quality checks; every page depends on it, and translators change it on their own cadence. |
| CiaDataAccess | Existing library, kept as is; one place loads and validates CIA data. |
| OpsSignals | Cross-cutting concern with its own data (signal events) used by every subscription service. |
| AccountSession | Distinct lifecycle and data (accounts, sessions) and a security boundary; an outside identity provider sits behind it. |
| SiteFrame | The one frame every page shares; changes with navigation, not with page content. |
| ParliamentAnalytics | Single owner of derived figures, so public dashboards and members files can never disagree (ADR-006). |
| SiteSearch | Its own index and matching rules, reused by the homepage and by alerts. |
| DashboardFramework | Common dashboard behaviour (finding, states, accessibility) written once for 14 views. |
| Dashboards | View-specific findings and charts; change per dashboard. |
| NewsCatalogue | Owns articles and their list; driven by the article pipeline. |
| HomePage | Composes other components into the audience paths; changes with editorial priorities. |
| ContentPages | Long-text pages with their own layout and rare changes. |
| LearnSection | Owns lessons, which are new editorial content with their own lifecycle. |
| Subscription | Distinct data (plans, subscriptions), a payment provider behind it, and legal and tax obligations. |
| MembersAccessGate | A single security decision point in front of all members-only content (ADR-005). |
| Notifier | Isolates the email provider; briefing and alerts share templates and failure logging. |
| SavedSearchAlerts | Owns saved searches and digests, with a nightly lifecycle. |
| MembersContentBuilder | Nightly batch with its own schedule, writing to the private store. |
| BriefingPublisher | Weekly editorial publishing with its own trigger (the maintainer). |
| MembersArea | Members-only pages; separate from the free site so it can fail without affecting it. |
| PersonalDataRequests | Orchestrates export and deletion across components without creating a dependency cycle (ADR-007). |

**Alternatives Rejected** (details in `decisions.md`):
- Accounts: Amazon Cognito and payment-provider-only login (ADR-002).
- Payments: Paddle and Lemon Squeezy as merchant of record (ADR-003).
- Email: Amazon SES and Postmark (ADR-004).
- Members data: an always-on service, and computing in the browser (ADR-005).
- Derived figures computed inside each dashboard (ADR-006).
- Account deletion through events instead of an orchestrating component (ADR-007).

## Sources

- Initial description: persona-led UI redesign [desc]
- `requirements.md` FR1–FR9, NFR1–NFR11; `stories.md` US1.1–US9.3; `personas.md`
- `architecture.md`, `component-inventory.md`: static site, existing CIA Data Library and dashboards
- `domain-design-questions.md`: Supabase Auth [Q1], Stripe Billing with Stripe Tax [Q2], Resend [Q3], nightly job with an edge check [Q4], €9 a month or €90 a year [Q5]

## Assumptions & Open Questions

- [assumption] Supabase Postgres holds accounts, subscription status and saved searches; the private object store for members-only files is chosen in Infrastructure Design (S3 private prefix or Supabase Storage).
- [assumption] The error-rate alert threshold for OpsSignals is set in NFR Design.
