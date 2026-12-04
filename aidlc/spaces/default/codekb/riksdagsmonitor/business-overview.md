# Business Overview: riksdagsmonitor

> Source: reverse-engineering scan of commit `7013442c` (2026-12-04). Claims come from code, config, and git history unless they are marked **(doc claim)**, meaning the repository's own documentation states them and the code was not verified, or **(hypothesis)**.

## Purpose

Riksdagsmonitor is a public, non-commercial **Swedish political-intelligence website** owned by Hack23 AB under the Apache-2.0 licence. It is served at `riksdagsmonitor.com` (`CNAME`, `package.json` `homepage`). It has two halves:

1. **Interactive transparency dashboards.** Static HTML pages with TypeScript Chart.js and D3 dashboards that visualise data about the Swedish Riksdag (parliament): MPs, parties, committees, ministries, voting, risk scores, seasonal activity, and election cycles. The data comes from the sister project **CIA (Citizen Intelligence Agency, `Hack23/cia`)** as CSV exports.
2. **An autonomous AI "newsroom".** Fourteen scheduled GitHub Agentic Workflows run Claude models (`claude-opus-5.5`; `claude-sonnet-4.6` for translation). They download parliamentary and government documents plus economic context, write structured intelligence-analysis artifacts that a blocking gate validates, then aggregate those artifacts into news articles that are rendered into 14 languages and published as static HTML.

The project also publishes its reusable browser utilities as the npm package `riksdagsmonitor` (theme, chart factory, resilient data loader, CIA loaders, and dashboards).

## Stated Mission and Audience (doc claim)

- Mission: "Strengthen Swedish democracy through systematic transparency" (`README.md`).
- Audiences named in docs and JSDoc: citizens, journalists, researchers, NGOs/policymakers, and corporations (`src/browser/main.ts` `@marketing` tag).
- Positioning: non-partisan with equal treatment of the 8 Riksdag parties, public data only, no user accounts, ads, or tracking.
- **(hypothesis)** JSDoc `@business` tags mention "API subscribers" and a "freemium/enterprise subscription model". No code implements accounts, payments, or an API, so treat these as aspirations rather than scope.

## Key Functionality (verified in code)

| Capability | Where it lives | Notes |
|---|---|---|
| Homepage with 11 lazily loaded dashboards and hero stats | `index*.html`, `src/browser/main.ts`, `src/browser/dashboards/` | IntersectionObserver lazy loading; stats baked into HTML at deploy |
| 9 standalone dashboard pages, each in 14 languages | `dashboards/*.html` | Generated from homepage sections by `scripts/build-dashboard-pages.py` |
| CIA Intelligence Dashboard | `dashboard/index*.html`, `src/browser/cia-entry.ts`, `src/browser/cia/` | Overview, risk alerts, party performance, election predictions, top-10 MPs, voting heat map, committees, ministries, demographics, documents |
| Politician dashboard | `politician-dashboard*.html` | 349 current MPs, risk profiles |
| AI news articles in 14 languages | `news/*.html`, `scripts/render-lib/`, `.github/workflows/news-*.md` | 14 article types (propositions, motions, committee reports, interpellations, week/month/quarter/year ahead, weekly/monthly review, evening analysis, realtime monitor, election cycle, translate) |
| Political-intelligence index | `political-intelligence*.html`, `scripts/political-intelligence/` | Catalogue of methodologies and artifact families |
| Machine-readable feeds | `rss*.xml`, `sitemap.xml`, `sitemap*.html`, JSON-LD | SEO with `hreflang` alternates |
| Daily CIA data refresh | `.github/workflows/update-cia-csv-data.yml` | 03:30 UTC; opens a PR with refreshed CSVs |

Supported languages (14): en, sv, da, no, fi, de, fr, es, nl, ar (RTL), he (RTL), ja, ko, zh.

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

- Data processed is public. The doc claim is GDPR Art. 6(1)(e/f) and Art. 9(2)(e/g) for political opinions of public officials. No end-user PII is collected, which is consistent with the code: no forms, no auth, and only `localStorage` for caching and theme.
- The project is documented under the Hack23 ISMS (ISO 27001, NIST CSF 2.0, CIS v8.1, EU CRA self-assessment). Those are document-level claims; see `code-quality-assessment.md` for the documentation assessment.
- AI-generated political content is a reputational and integrity risk area. The repo mitigates it in code through the analysis gate, sanitised rendering, and translation validation, but publishes with no human editor (doc claim: "zero human editors").
