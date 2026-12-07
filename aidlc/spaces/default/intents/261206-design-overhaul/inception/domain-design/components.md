# Components: US-0405 design overhaul

The building blocks this work writes or changes, in an existing site. Eight of the ten are existing code that this work changes. Two are new: `DashboardAccessPolicy` and `DashboardGate`. They come from `requirements.md` (requirements), `stories.md` (stories), the code notes `architecture.md` (architecture) and `component-inventory.md` (component-inventory), and the answers in `domain-design-questions.md`.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Mandated`: "ALWAYS update all 14 language variants when changing a page's content."
- [Q1]–[Q6] `domain-design-questions.md` in this folder. Q6 replaced the data-protection parts of Q1 and Q5.
- Refined Mockups `mockups.md`: the subscriber split (4 free, 10 subscribers) and its gate states.
- Checked in the repo on 2026-12-07:
  - The daily refresh (`.github/workflows/update-cia-csv-data.yml`) copies every CSV verbatim from the public `Hack23/cia` repository (`service.data.impl/sample-data`).
  - The loader (`src/browser/cia/data-loader.ts`) and several dashboards fall back to that public copy.
  - The schema registry (`src/browser/cia/csv-contracts.ts`) maps 29 files to dashboard slugs.

```yaml
components:
  - name: DesignFoundation
    summary: The Direction A stylesheet for both themes, and the only CSS that styles page content.
    behaviour: >
      styles.css declares cascade layers in a fixed order (legacy, foundation, components, pages),
      so foundation rules always beat older ones. The few older rules still needed move into
      styles/foundation/, and the rest of the 14,262 older lines are deleted. CSS bytes per page must
      not exceed the baseline, and no new font family or third-party CSS is added. Tokens exist for
      light and dark, chosen only by the data-theme attribute on the root, never by the computer's
      setting. No patterned backgrounds in either theme. Tables become stacked rows below the phone
      breakpoint.
    responsibilities:
      - type (Source Serif 4 headings without hyphenation, Public Sans body)
      - one content width and edges on every page
      - one card grid
      - ruled tables and stacked rows on phone
      - light and dark colour tokens
      - removing the old decorations (numbered headings, list markers, section panels, scan lines)
    depends_on: []
    dependents:
      - component: SiteFrame
        interaction: frame markup uses foundation classes and tokens
      - component: PageRenderers
        interaction: page markup uses foundation classes and tokens
      - component: DashboardGate
        interaction: gate notices use the notice styles
      - component: DesignConformanceSuite
        interaction: tests read computed styles produced by the foundation
    external_dependencies:
      - name: Google Fonts (self-hosted Source Serif 4 and Public Sans as today)
        kind: other
        purpose: the two type families
    entities:
      - name: DesignToken
        identifier: name
        attributes: [name, lightValue, darkValue, role]
      - name: CascadeLayer
        identifier: name
        attributes: [name, order, sources]

  - name: ThemeController
    summary: Decides light or dark and keeps the choice.
    behaviour: >
      On first load, before paint, a small first-party script file loaded in the head sets data-theme
      from the stored choice, or from the computer's setting when nothing is stored. It is a file, not
      inline code, so the Content Security Policy needs no hash. SiteFrame and FrameNormaliser put the
      same script tag on every page, the older news pages included. The theme button flips data-theme, stores
      the choice and updates aria-pressed. The stored choice always wins over the computer's setting.
    responsibilities:
      - the data-theme attribute on every page
      - the theme button's state and label
    depends_on:
      - component: SiteFrame
        interaction: finds the theme button the frame renders
        style: sync
    dependents: []
    external_dependencies:
      - name: localStorage
        kind: other
        purpose: remember the visitor's theme choice
    entities:
      - name: ThemePreference
        identifier: storageKey
        attributes: [storageKey, value]

  - name: SiteFrame
    summary: The shared header and footer that every page carries.
    behaviour: >
      Built in one place (scripts/render-lib/chrome). The header shows the site name, the tagline
      "Sweden's parliament, explained. Open source." in the page's interface language, the menu,
      the language picker, the theme button and Subscribe (or "Your account" when signed in).
      In the footer, the links are followed by the 14 languages, each by its own name with a lang
      attribute. Right to left for Arabic and Hebrew. All texts come from the frame locale namespace
      in 14 languages.
    responsibilities:
      - header and footer markup
      - tagline and footer language row
    depends_on:
      - component: DesignFoundation
        interaction: frame styles and tokens
        style: sync
      - component: InterfaceTexts
        interaction: frame texts in 14 languages
        style: sync
    dependents:
      - component: FrameNormaliser
        interaction: puts this frame on static and older pages
      - component: PageRenderers
        interaction: generators include this frame
      - component: ThemeController
        interaction: uses the theme button
    external_dependencies: []
    entities:
      - name: LanguageLink
        identifier: code
        attributes: [code, ownName, href, dir]

  - name: InterfaceTexts
    summary: The interface texts in 14 languages and the check that none is missing.
    behaviour: >
      Each new or changed text (tagline, gate notice, "For subscribers", stacked-row labels) is added
      in all 14 languages. Subscriber texts never claim exclusive or private data (ADR-002). AI drafts are fine. check:interface-text fails on a missing language. Approval
      and native-check records are added by the maintainer before release.
    responsibilities:
      - frame, gate and page interface texts in 14 languages
      - the completeness and casing check
    depends_on: []
    dependents:
      - component: SiteFrame
        interaction: frame texts
      - component: DashboardGate
        interaction: gate texts
      - component: PageRenderers
        interaction: page texts
    external_dependencies: []
    entities:
      - name: InterfaceText
        identifier: key
        attributes: [key, namespace, translations, approvalRecord]

  - name: FrameNormaliser
    summary: Puts the current shared frame and foundation links on static pages and the 560 older news pages.
    behaviour: >
      scripts/normalize-static-html-chrome is extended to recognise the older news page layout
      (February to early April 2026) and replace its old header and footer with SiteFrame's, keeping
      the article body, metadata and links unchanged. It runs idempotently in the prebuild, so one
      place owns the frame.
    responsibilities:
      - frame on every static page, including the politician dashboard, political-intelligence and sitemap pages
      - frame on the older news pages
    depends_on:
      - component: SiteFrame
        interaction: frame markup to insert
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: PageRenderers
    summary: The generators and templates that build each page kind in the Direction A layout.
    behaviour: >
      Homepage, news list, article generator (scripts/render-lib/article*), dashboard pages
      (scripts/build-dashboard-pages.py), dashboard hub, Learn, Subscribe, sign-in, account, members'
      area, privacy and open data build their markup to match their boards. They keep every
      data-rm-*, data-i18n and container id that the browser code relies on. The hub shows the access
      column from DashboardAccessPolicy. The hub and Subscribe copy describe what subscribers get as the
      interactive dashboards, never as exclusive or private data (ADR-002). The open data page lists every dataset as today, credits the
      CIA project as the source, links the licence, and fills in each file's build date at build time.
    responsibilities:
      - page markup for every page kind
      - hub access column and open data download list (all datasets, with source credit)
    depends_on:
      - component: DesignFoundation
        interaction: page classes and tokens
        style: sync
      - component: SiteFrame
        interaction: frame on generated pages
        style: sync
      - component: InterfaceTexts
        interaction: page texts
        style: sync
      - component: DashboardAccessPolicy
        interaction: which dashboards are free or for subscribers
        style: sync
    dependents: []
    external_dependencies: []
    entities:
      - name: OpenDataEntry
        identifier: filePath
        attributes: [filePath, name, format, size, builtAt, licenceUrl, sourceCredit]

  - name: DashboardAccessPolicy
    summary: The single list of which dashboards are free and which are for subscribers.
    behaviour: >
      A typed module that the hub and the gate read. Free: Attendance, Close votes, Government
      alignment, Committee workload. Subscribers: Parties, Coalitions, Committees, Ministers, Members
      (politician dashboard), Election cycle, Before the election, Seasonal patterns, Unusual activity,
      Risk indicators. It lists dashboards only, never data files: the data is public open data [Q6].
      A contract test checks that every dashboard slug in csv-contracts.ts exists in this list, so the
      two registries cannot drift.
    responsibilities:
      - dashboard access tier
    depends_on: []
    dependents:
      - component: PageRenderers
        interaction: hub access column
      - component: DashboardGate
        interaction: is this dashboard gated
    external_dependencies: []
    entities:
      - name: DashboardAccess
        identifier: dashboardSlug
        attributes: [dashboardSlug, tier]

  - name: DashboardGate
    summary: Shows a subscriber dashboard only to an active subscriber, and the right notice to everyone else.
    behaviour: >
      On a subscriber dashboard, the gate reuses the members' area session and subscription check
      (src/browser/members/gate.ts). States: checking; subscribed; signed out or never subscribed
      ("For subscribers" notice with Subscribe and Sign in); subscription ended; unavailable. Only in
      the subscribed state does it mount the dashboard, which then loads its data as today. The flow is
      one-way: the gate decides, then mounts; the dashboard never reports back to the gate. The page's
      name, summary and "what you get" are in the HTML for every visitor and for search engines. Sign in
      returns to the same dashboard. Free dashboards never run the gate. This is a product gate on the
      interactive dashboards, not data protection: the CSVs stay public [Q6].
    responsibilities:
      - gate states on the 10 subscriber dashboards
      - mounting the dashboard once access is confirmed
      - return path after sign-in
    depends_on:
      - component: DashboardAccessPolicy
        interaction: whether this dashboard is gated
        style: sync
      - component: MembersAccess
        interaction: session and subscription check, returning a typed AccessResult
        style: sync
      - component: InterfaceTexts
        interaction: notice texts
        style: sync
      - component: DesignFoundation
        interaction: notice styles
        style: sync
    dependents: []
    external_dependencies: []
    entities:
      - name: GateState
        identifier: dashboardSlug
        attributes: [dashboardSlug, state]
        references:
          - entity: DashboardAccess
            owned_by: DashboardAccessPolicy
            relationship: a gate state exists only for a dashboard whose tier is subscribers

  - name: MembersAccess
    summary: The existing subscription-status check, reused by the dashboard gate through a small mapping and a short cache.
    behaviour: >
      Existing code: fetchStatus in src/browser/billing/api.ts calls GET /api/subscription-status
      (supabase/functions/subscription-status), which the account page already uses. It answers
      unavailable, signed_out, or signed_in with a subscription status. This work adds one small browser
      function, accessFromStatus, that maps that answer to a typed AccessResult: subscribed (status
      active or trialing, the same set the members' file service treats as active); no-subscription
      (signed in, status null: never subscribed); ended (any other status); signed-out; unavailable.
      It does not use requestMembers in src/browser/members/gate.ts, which fetches a members' file and
      cannot tell never-subscribed apart. The result is cached in sessionStorage under one fixed key
      (rm.access.v1) as status and timestamp, for 5 minutes, and cleared on sign-out in this tab. Up to
      5 minutes of staleness is accepted, including after sign-out or cancelling in another tab, because
      the gate guards no data (ADR-002). No server change is needed.
    responsibilities:
      - mapping subscription status to a typed AccessResult
      - the short status cache
    depends_on: []
    dependents:
      - component: DashboardGate
        interaction: access check
    external_dependencies:
      - name: Supabase Auth (session) and the subscription-status function
        kind: third-party-api
        purpose: sessions and subscription status
      - name: Stripe (through the existing subscription store)
        kind: third-party-api
        purpose: subscription status
    entities:
      - name: AccessResult
        identifier: storageKey
        attributes: [storageKey, status, checkedAt]

  - name: DesignConformanceSuite
    summary: The tests that prove the design holds, and the Lighthouse batch over every page.
    behaviour: >
      Vitest and Cypress checks, written before each change, on each page kind at 360 px and 1600 px:
      fonts, edges, card grid, no old decorations, theme rule, frame language row, and the gate states.
      A Lighthouse batch runs on every HTML page the build outputs, records the baseline first, and
      lists any page below 90. Existing tests that pin today's frame are updated on purpose, not deleted.
    responsibilities:
      - design regression tests
      - Lighthouse baseline and final run
    depends_on:
      - component: DesignFoundation
        interaction: reads computed styles
        style: sync
    dependents: []
    external_dependencies:
      - name: Lighthouse CI, Cypress, Vitest
        kind: other
        purpose: automated proof
    entities:
      - name: LighthouseResult
        identifier: pageUrl
        attributes: [pageUrl, performance, accessibility, run]
```

## Component Diagram

```mermaid
graph LR
  SiteFrame -->|frame styles| DesignFoundation
  SiteFrame -->|frame texts| InterfaceTexts
  ThemeController -->|theme button| SiteFrame
  FrameNormaliser -->|frame markup| SiteFrame
  PageRenderers -->|page styles| DesignFoundation
  PageRenderers -->|frame| SiteFrame
  PageRenderers -->|page texts| InterfaceTexts
  PageRenderers -->|access tiers| DashboardAccessPolicy
  DashboardGate -->|is gated| DashboardAccessPolicy
  DashboardGate -->|AccessResult| MembersAccess
  DashboardGate -->|notice texts| InterfaceTexts
  DashboardGate -->|notice styles| DesignFoundation
  DesignConformanceSuite -->|computed styles| DesignFoundation
```

Text version: the foundation, the interface texts, the access list and the members' access check are the base. The frame builds on the foundation and the texts. The renderers, the normaliser and the theme build on the frame. The gate reads the access list and the members' check, then mounts the dashboard. The dashboard loads its public data as it does today.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| DesignFoundation | Direction A CSS, both themes | none | SiteFrame, PageRenderers, DashboardGate, DesignConformanceSuite | DesignToken, CascadeLayer |
| ThemeController | Light or dark, remembered | SiteFrame | none | ThemePreference |
| SiteFrame | Shared header and footer | DesignFoundation, InterfaceTexts | FrameNormaliser, PageRenderers, ThemeController | LanguageLink |
| InterfaceTexts | 14-language texts and check | none | SiteFrame, DashboardGate, PageRenderers | InterfaceText |
| FrameNormaliser | Frame on static and older pages | SiteFrame | none | none |
| PageRenderers | Page markup per kind | DesignFoundation, SiteFrame, InterfaceTexts, DashboardAccessPolicy | none | OpenDataEntry |
| DashboardAccessPolicy | Free or subscriber, per dashboard | none | PageRenderers, DashboardGate | DashboardAccess |
| DashboardGate | Gate states on subscriber dashboards | DashboardAccessPolicy, MembersAccess, InterfaceTexts, DesignFoundation | none | GateState |
| MembersAccess | Subscription status as AccessResult, cached | none | DashboardGate | AccessResult |
| DesignConformanceSuite | Design tests and Lighthouse | DesignFoundation | none | LighthouseResult |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| DesignToken | DesignFoundation | name | name, lightValue, darkValue, role | none |
| CascadeLayer | DesignFoundation | name | name, order, sources | none |
| ThemePreference | ThemeController | storageKey | storageKey, value | none |
| LanguageLink | SiteFrame | code | code, ownName, href, dir | none |
| InterfaceText | InterfaceTexts | key | key, namespace, translations, approvalRecord | none |
| OpenDataEntry | PageRenderers | filePath | filePath, name, format, size, builtAt, licenceUrl, sourceCredit | none |
| DashboardAccess | DashboardAccessPolicy | dashboardSlug | dashboardSlug, tier | none |
| GateState | DashboardGate | dashboardSlug | dashboardSlug, state | DashboardAccess |
| AccessResult | MembersAccess | storageKey | storageKey, status, checkedAt | none |
| LighthouseResult | DesignConformanceSuite | pageUrl | pageUrl, performance, accessibility, run | none |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| DesignFoundation | Source Serif 4 and Public Sans, served as today | other | the two type families |
| ThemeController | localStorage | other | remember the theme choice |
| MembersAccess | Supabase Auth and the subscription-status function | third-party-api | sessions and subscription status |
| MembersAccess | Stripe, through the subscription store | third-party-api | subscription status |
| DesignConformanceSuite | Lighthouse CI, Cypress, Vitest | other | automated proof |

## Unchanged on purpose

These read `cia-data/` and stay as they are, because the data stays public [Q6] (review finding R-01):
- the daily refresh `update-cia-csv-data.yml` and the scripts in `cia-data/`
- the build copy in `package.json` `postbuild` and the `dist/cia-data` check in `deploy-s3.yml`
- the loader `src/browser/cia/data-loader.ts`, with its fallback to the upstream copy
- the schema registry `src/browser/cia/csv-contracts.ts` and its tests
- the members' content build (`scripts/build-members-content`) and the service worker's data cache

The npm package does not ship `cia-data/` (`package.json` `files` lists only `dist/lib`), so it is not affected.

## Rationale

| Component | Why it is a separate building block |
|---|---|
| DesignFoundation | One concern, the look, which changes on its own rate. It is the one place that decides what CSS wins (ADR-001). |
| ThemeController | Runtime behaviour with its own state, separate from static styles (ADR-004). |
| SiteFrame | Already single-source and used by every generator. Keeping it one block keeps tagline and footer changes in one place. |
| InterfaceTexts | Its own lifecycle (translations, approval records) and its own check. |
| FrameNormaliser | Changes existing HTML at build time rather than generating it. Its own risk (560 pages), its own tests (ADR-003). |
| PageRenderers | Grouped as one block because they share one contract: keep the behaviour hooks and use foundation classes. Units Generation may split them by page kind. |
| DashboardAccessPolicy | One list, two readers, plus a parity test against csv-contracts.ts. Without it the hub and the gate would drift (ADR-002). |
| DashboardGate | New behaviour with its own states, separate from rendering. |
| MembersAccess | Existing, already owns sessions and subscription status. It is reused, not copied, and gains only a short status cache (ADR-002). |
| DesignConformanceSuite | Proof that outlives the build, run on every change (NFR4, NFR1). |

**Alternatives Rejected:**
- Splitting PageRenderers per page now: left to Units Generation.
- Keeping the access tiers inside each dashboard page: they would drift.
- Moving the data to a private bucket: the data is public at its source (ADR-005).

See `decisions.md`.

## Assumptions & Open Questions

- [assumption] Subscriber gating is a scope change from Refined Mockups (Q8). Its requirement and story wording are confirmed in Units Generation, with US1.8 as the home story.
