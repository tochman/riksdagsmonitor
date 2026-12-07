# Business Overview: riksdagsmonitor

> Source: full reverse-engineering scan of commit `7013442c` (2026-12-04), updated by a focused scan of the pages, styles, frame and interface languages at commit `418d9609` (2026-12-06, intent `design-overhaul`). Sections about the newsroom, data pipelines and governance come from the first scan and were not re-verified. Claims come from code, config, and git history unless they are marked **(doc claim)**, meaning the repository's own documentation states them and the code was not verified, or **(hypothesis)**.

## Purpose

Riksdagsmonitor is a public, non-commercial **Swedish political-intelligence website** owned by Hack23 AB under the Apache-2.0 licence. It is served at `riksdagsmonitor.com` (`CNAME`, `package.json` `homepage`). It has two halves:

1. **Interactive transparency dashboards.** Static HTML pages with TypeScript Chart.js and D3 dashboards that visualise data about the Swedish Riksdag (parliament): MPs, parties, committees, ministries, voting, risk scores, seasonal activity, and election cycles. The data comes from the sister project **CIA (Citizen Intelligence Agency, `Hack23/cia`)** as CSV exports.
2. **An autonomous AI "newsroom".** Fourteen scheduled GitHub Agentic Workflows run Claude models (`claude-opus-5.5`; `claude-sonnet-4.6` for translation). They download parliamentary and government documents plus economic context, write structured intelligence-analysis artifacts that a blocking gate validates, then aggregate those artifacts into news articles that are rendered into 14 languages and published as static HTML.

The project also publishes its reusable browser utilities as the npm package `riksdagsmonitor` (theme, chart factory, resilient data loader, CIA loaders, and dashboards).

Since the persona-led redesign (US-0403, commits `c7347f3` to `418d960`, 2026-12-04 to 2026-12-06) the site also has a **Learn** section, an **open-data** page, a **privacy** page and a paid tier: **Subscribe**, **sign-in**, **account** and a **members' area** (weekly briefings, voting histories, committee forecasts, saved searches with email alerts). Article reading, dashboards, Learn and open data stay free (`subscribe/index.html` comparison table). The interface is in 14 languages; articles and lessons are in English and Swedish only.

## Stated Mission and Audience (doc claim)

- Mission: "Strengthen Swedish democracy through systematic transparency" (`README.md`).
- Audiences named in docs and JSDoc: citizens, journalists, researchers, NGOs/policymakers, and corporations (`src/browser/main.ts` `@marketing` tag).
- Positioning: non-partisan with equal treatment of the 8 Riksdag parties, public data only, no ads or tracking. Accounts are optional: "You can read the whole site without an account" (`privacy.html`).
- The freemium model that JSDoc `@business` tags described is now built: a subscription at €9 a month or €90 a year (`subscribe/index.html`, `index.html` subscription band) adds the members' features. Payments run on Stripe and accounts on Supabase (`privacy.html`; the `supabase/functions/` backend was not analyzed in this scan).

## Key Functionality (verified in code)

| Capability | Where it lives | Notes |
|---|---|---|
| Homepage ("What Sweden's parliament decided this week") | `index.html` (one file; `<main>` written by `scripts/generate-homepage/`), `src/browser/home/` | Hemicycle of the 349 seats, "This week in the chamber" (EN and SV lists), record search over `/data/search-index.json`, "How a bill becomes law" steps, subscription band. No dashboards on the homepage any more |
| Dashboard hub | `dashboard/index.html`, `src/browser/cia-entry.ts`, `src/browser/cia/` | Framework section plus the older CIA charts (overview, risk alerts, party performance, election predictions, top-10 MPs, voting heat map, committees, ministries, demographics, documents) and tiles to the dashboard pages |
| 13 dashboard pages, one file each | `dashboards/*.html` (hand-maintained), `src/browser/dashboard-framework/`, `src/browser/dashboard-views/`, `src/browser/dashboards/` | 9 older dashboards plus 4 framework views (votes with the government, closest votes, attendance, committee workload); interface translated in the browser |
| Politician dashboard | `politician-dashboard.html` | 349 current MPs, risk profiles (outside the 2026-12-06 scan) |
| AI news articles in English and Swedish | `news/*.html` (1,042 article files, 521 per language), `scripts/render-lib/`, `.github/workflows/news-*.md` | 14 article types (propositions, motions, committee reports, interpellations, week/month/quarter/year ahead, weekly/monthly review, evening analysis, realtime monitor, election cycle, translate). Other interface languages show a note that the article is in English or Swedish |
| Learn | `learn/index.html`, `learn/<n>-<slug>-{en,sv}.html`, `scripts/generate-learn/` | Five short lessons on how the Riksdag works, each built around a real vote, with questions to discuss |
| Open data and privacy | `open-data/index.html`, `privacy.html`, `privacy_sv.html`, `scripts/generate-content-pages/` | Every CSV with size and download link; what the site keeps about account holders |
| Subscribe, sign-in, account, members' area | `subscribe/`, `sign-in/`, `account/`, `members/**` (generated by `scripts/generate-content-pages/`), `src/browser/billing/`, `src/browser/sign-in/`, `src/browser/members/` | Email-link sign-in (no password), Stripe checkout and portal, data export and account deletion, members' content shown only after an access check |
| Political-intelligence index | `political-intelligence*.html`, `scripts/political-intelligence/` | Catalogue of methodologies and artifact families |
| Machine-readable feeds | `rss*.xml`, `sitemap.xml`, `sitemap*.html`, JSON-LD | SEO with `hreflang` alternates |
| Daily CIA data refresh | `.github/workflows/update-cia-csv-data.yml` | 03:30 UTC; opens a PR with refreshed CSVs |

Supported interface languages (14): en, sv, da, no, fi, de, fr, es, nl, ar (RTL), he (RTL), ja, ko, zh. Since 2026-12-04 each interface page exists once, in English, and i18next translates it in the browser (`?lang=xx`, saved choice, then browser language; `src/browser/i18n/`). Articles, lessons and the privacy page are content pages in English and Swedish that keep their own language.

## Business Domain and Ubiquitous Language

These terms appear consistently in code and are candidates for Domain Design:

- **Riksdag**: the Swedish parliament. **Regering / Regeringskansliet**: the government offices. **Myndigheter**: government agencies (Statskontoret supplies agency structure and budget data).
- **Ledamot (MP)**: one of 349 current members. **Parti (party)**: the 8 Riksdag parties. **Utskott (committee)**: 15 committees with org codes in `src/browser/cia/sources.ts`.
- **Parliamentary document types** (`doktyp`, normalised in `scripts/mcp-client/document-types.ts`): proposition (government bill), motion, betänkande (committee report), interpellation, fråga (written question), SOU/Ds (inquiries). The stable identifier is `dok_id`.
- **Votering (vote)** and voting group, **anförande (speech)**, **kalendarium (calendar)**, **Lagrådet** (Council on Legislation opinions), **RiR** (Riksrevisionen audit follow-ups, `data/rir-followups.json`).
- **Coalition**: e.g. the Tidö Agreement (176 of 349 seats, **doc claim**), coalition scenarios and mathematics.
- **Risk score / 45 transparency rules / anomaly (Z-score)**: CIA-derived MP and party risk analytics.
- **Analysis artifact**: a Markdown document such as `swot-analysis.md`, `risk-assessment.md`, `executive-brief.md`, or `synthesis-summary.md`, written per run under `analysis/daily/<date>/<subfolder>/`. Artifacts are grouped into **Families A to D**. **Tier-C** runs need 14 artifacts and single-type runs need 9 (doc claim; enforced by `scripts/agentic/gate-checks/artifact-existence.ts`).
- **PIR (Priority Intelligence Requirement)**: tracked and rolled forward across runs (`scripts/roll-forward-pirs/`, `schemas/pir-status.schema.json`).
- **Article type**: registry in `analysis/article-types.json`, with horizon, lookback, word floor, IMF policy, and workflow per type.
- **Executive brief**: the core article source that is translated into 13 languages.

### Candidate domain entities (input for Domain Design)

| Entity | Evidence |
|---|---|
| Politician/MP, Party, Committee, Ministry | `src/browser/cia/types.ts` (`MPRanking`, `PartyEntry`, `CommitteeEntry`, `MinistryEntry`), CIA CSV contracts in `src/browser/cia/csv-contracts.ts` |
| ParliamentaryDocument (`RiksdagDocument`), Vote, Speech, CalendarEvent | `scripts/types/mcp.ts`, `scripts/mcp-client/methods/` |
| AnalysisRun / AnalysisArtifact / GateResult | `scripts/agentic/`, `analysis/templates/` |
| Article (metadata, language variants, quality score) | `scripts/types/article.ts`, `news/metadata/*.schema.json` |
| ArticleType registry entry | `analysis/article-types.json`, `schemas/article-types.schema.json` |
| EconomicIndicator / context (IMF, World Bank, SCB, Riksbank) | `scripts/imf/`, `scripts/world-bank-*`, `scripts/scb-*` |
| PollingContext, RiR follow-up, PIR status | `schemas/polling-context.schema.json`, `schemas/rir-followups-schema.json`, `schemas/pir-status.schema.json` |

## Business Rules Evident in Code

- **Evidence standard**: every analytical claim must cite a `dok_id`, a named actor, a vote count, or a primary-source URL. `scripts/agentic/gate-checks/evidence-citations.ts` enforces this.
- **No stubs**: artifacts containing placeholders (`TODO:`, `AI_MUST_REPLACE`, `[REQUIRED]`) fail the gate (`scripts/agentic/gate-checks/no-stubs.ts`).
- **Two-pass analysis**: a Pass-1 snapshot is compared against Pass-2 to prove improvement (`gate-checks/pass2-evidence.ts`; `analysis/daily/*/*/pass1/` is gitignored).
- **Language parity**: translation validators block missing or partial translations (`scripts/validators/news-translations`, `executive-brief-translations`).
- **Article ordering and SEO** are generated deterministically from artifacts (`scripts/render-lib/aggregator/order.ts`, `seo/`).

## Scope and Intent So Far (from git history and content)

| Period | Evidence | Interpretation |
|---|---|---|
| 2022-06 to 2022-12 | 15 commits ("Initial commit", "first version") | Placeholder or early static site |
| 2026-01 to 2026-05 | 10,263 commits. Across all of 2026, 4,977 of the 11,203 commits (about 44%) are by `copilot-swe-agent[bot]` | Main build-out: dashboards migrated from JS IIFEs to `src/browser/` TS (legacy purge 2026-04-25, per `vitest.config.js`), agentic newsroom, 14-language rendering, ISMS documentation |
| 2026-02-10 to 2026-06-13 | Committed `news/` articles (935, 1,062, 1,610, 2,480, and 14 per month) and `analysis/daily/` | Newsroom produced and committed content |
| 2026-06 to 2026-11 | 940 commits, mainly dependabot, releases v1.0.98 to v1.0.102, gh-aw and Claude model upgrades | Maintenance mode. No committed content after 2026-06-13 **(open question: is the newsroom paused or publishing elsewhere?)** |

Election focus: much of the content and two root documents (`SwedishElection2026PoliticalAttacks.md`, `media-framing-analysis.md`) target the Swedish general election of September 2026. The `media-framing-analysis.md` review was due 2026-09-20.

## Compliance and Security Context

- Data processed is mostly public. The doc claim is GDPR Art. 6(1)(e/f) and Art. 9(2)(e/g) for political opinions of public officials. Since the members' area (U6 to U8) the site stores end-user personal data for account holders: email address, plan, subscription status and saved searches (`privacy.html`, "What we keep"), with Supabase, Stripe and an email provider as processors. Readers without an account still give none; the browser keeps only the theme and language choice and data caches in `localStorage`.
- The project is documented under the Hack23 ISMS (ISO 27001, NIST CSF 2.0, CIS v8.1, EU CRA self-assessment). Those are document-level claims; see `code-quality-assessment.md` for the documentation assessment.
- AI-generated political content is a reputational and integrity risk area. The repo mitigates it in code through the analysis gate, sanitised rendering, and translation validation, but publishes with no human editor (doc claim: "zero human editors").

## Current Initiative: Professional Design Overhaul (US-0405)

Intent `design-overhaul` (2026-12-06) asks for every public page to match the chosen "Direction A" design: Source Serif 4 headings, Public Sans body text, a white ground, one card grid, one content width, a seamless background, the old `styles.css` rules removed, a tagline in the header, a row of the 14 languages in the footer, and a dark-mode colour for the Subscribe button, with behaviour unchanged and all 14 language variants kept.

What the 2026-12-06 scan found (details in `architecture.md`, Presentation Layer, and `code-quality-assessment.md`, Presentation Layer Findings):

- The Direction A tokens, fonts, frame and page styles exist (`styles/foundation/`) and the frame is on every generated and normalised page, but the legacy stylesheet loaded after them still sets the page body, headings, lists, sections and main width, so most of the page outside the header does not look like Direction A yet.
- The header and footer come from one builder, so the tagline and the language row are one change each, carried to every page by the prebuild.
- 560 older news articles (February to early April 2026) have the pre-Direction-A header and footer and depend entirely on the legacy stylesheet.
