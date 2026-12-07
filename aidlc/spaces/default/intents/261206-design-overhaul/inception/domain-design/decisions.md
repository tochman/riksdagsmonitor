# Architecture Decisions: US-0405 design overhaul

The decisions behind `components.md`, drawn from `requirements.md` (requirements), `stories.md` (stories), `architecture.md` (architecture), `component-inventory.md` (component-inventory) and the answers in `domain-design-questions.md`.

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q1]–[Q6] `domain-design-questions.md` in this folder. Q6 replaced the data-protection parts of Q1 and Q5.

## ADR-001: Cascade layers, then delete the older rules

- **Context:** `styles.css` imports the foundation before 14,262 lines of older rules, so the older body, heading, list, section and width rules win on every page (developer-scan). NFR6 forbids growing CSS per page.
- **Decision:** declare layers in a fixed order (legacy, foundation, components, pages), so the foundation always beats older rules. Move the few older rules still needed into the foundation, and delete the rest in this work. [Q3]
- **Consequences:**
  - Order no longer depends on import position.
  - CSS per page goes down.
  - Deleting rules can break pages that relied on them, so each page kind gets a conformance test first.
  - Article component styles that still use older tokens must be moved over.
- **Alternatives Rejected:**
  - Keeping the older rules in a low layer: dead weight, and it breaks NFR6's spirit.
  - Deleting page by page without layers: the old rules keep winning until the last page is done.
- **Security:** none. CSS only.

## ADR-002: One access list, and a gate on the dashboards rather than the data

- **Context:**
  - Refined Mockups made 10 dashboards subscriber-only.
  - Q1 first asked to protect the data too. But every CSV is copied verbatim each day from the public `Hack23/cia` repository (`.github/workflows/update-cia-csv-data.yml`), and the loader already falls back to that public copy (`src/browser/cia/data-loader.ts`). Of the 94 files in use, 62 serve only subscriber dashboards, 6 are shared with free pages and 26 serve free pages only.
  - The members' area already checks session and subscription status (`src/browser/members/gate.ts`).
- **Decision:** [Q6]
  - A single `DashboardAccessPolicy` module lists each dashboard's tier, and nothing about data files.
  - On a subscriber dashboard, `DashboardGate` asks `MembersAccess` for a typed `AccessResult`, mapped from the existing `GET /api/subscription-status` answer (`fetchStatus` in `src/browser/billing/api.ts`). It mounts the dashboard only when the visitor is subscribed. Every other result maps to a notice.
  - The data stays public open data, credited to CIA.
- **Consequences:**
  - What subscribers pay for is the interactive dashboards: charts, filters and comparisons. They are not paying for exclusive data, and the Subscribe and hub copy must say so honestly.
  - Nothing that reads `cia-data/` changes. See "Unchanged on purpose" in `components.md`.
  - A determined visitor can get the same numbers from the open data page or from upstream. That is accepted.
  - With a 5-minute status cache, moving between subscriber dashboards makes no extra server call.
  - A parity test keeps `csv-contracts.ts` dashboard slugs and the access list in step.
- **Alternatives Rejected:**
  - Moving our copies to a private bucket: the data stays public upstream, so it would add a credential and moving parts and protect nothing (Q6 B).
  - No gating at all: it was rejected at Refined Mockups (Q8) and again at Q6 C.
  - Tiers written into each page: they would drift.
- **Security:**
  - The gate is a product control in the browser, not an access control on data. No secret or personal data is behind it.
  - The subscription status still comes from the server through the existing function. The cached copy holds only the status and a timestamp, never a token, and is cleared on sign-out.

## ADR-003: The page normaliser owns the frame on older pages

- **Context:** 560 news pages from February to early April 2026 have no shared frame. A normaliser already puts the frame on static pages. [Q4]
- **Decision:** extend `scripts/normalize-static-html-chrome` to recognise the older news layout and replace its header and footer with `SiteFrame`'s, idempotently, in the prebuild.
- **Consequences:**
  - One place owns the frame.
  - Older pages pick up later frame changes automatically.
  - The normaliser must leave article bodies, metadata and links byte-identical apart from the frame. Tests compare before and after.
- **Alternatives Rejected:**
  - Regenerating from source data: the source for older articles may differ, so content could change.
  - A one-off rewrite script: a second frame owner that rots.
- **Security:** none.

## ADR-004: The site's choice decides the theme

- **Context:** today the computer's dark setting adds patterned backgrounds even when the site says light (requirements FR4).
- **Decision:**
  - Every theme rule keys on `data-theme` on the root.
  - A small first-party script file in the head sets it before paint, from the stored choice or else the computer's setting. SiteFrame and FrameNormaliser add its tag to every page, the older news pages included.
  - No `prefers-color-scheme` rule styles anything directly.
- **Consequences:**
  - The stored choice wins.
  - No flash on load.
  - The older media-query rules go with ADR-001.
- **Alternatives Rejected:**
  - Following only the computer's setting: it was rejected at Requirements.
  - Keeping both mechanisms: they conflict.
  - Inline script with a Content Security Policy hash: every page, the 560 older ones included, would need the hash updated whenever the script changes.
- **Security:** the script is a same-origin file, not inline code, so the Content Security Policy needs no new hash and no `unsafe-inline`.

## ADR-005: The dashboard data stays public open data

- **Context:** Q5 first chose to stop committing subscriber dashboards' CSVs. The data is public at its source (ADR-002), so removing our copies would not protect it. Review finding R-03 also showed that no Supabase credential can be limited to one folder, so an upload secret in Actions would reach the whole private bucket, members' files included.
- **Decision:** [Q6]
  - The daily refresh, the build copy, the open data page and the repository keep all CSVs, as today.
  - No private bucket path and no upload credential are added.
- **Consequences:**
  - No new secret and no workflow change, so there is no Normal change to the refresh workflow.
  - The open data page keeps every dataset and adds a credit to the CIA project as the source.
  - The open-source repository keeps carrying all the data.
- **Alternatives Rejected:**
  - Moving the 62 subscriber-only files to the private bucket through a dedicated upload function: it protects nothing and adds an attack surface (Q6 B).
  - Moving all of `cia-data/` out: free dashboards and open data would lose their source.
- **Security:** this removes the upload credential that the first design needed (review finding R-03), so the private bucket's exposure is unchanged.

## ADR-006: Subscriber dashboards stay indexable

- **Context:** gating could hide the pages from search engines. [Q2]
- **Decision:** each subscriber dashboard's name, summary and "what you get" stay in the HTML. Only the dashboard area waits on the gate, and the pages stay indexable.
- **Consequences:**
  - Search traffic still reaches these pages.
  - Search engines see the summary, not the data.
- **Alternatives Rejected:** marking them `noindex` would lose search reach for 10 pages.
- **Security:** none. No protected data is in the HTML.

## Assumptions & Open Questions

None.
