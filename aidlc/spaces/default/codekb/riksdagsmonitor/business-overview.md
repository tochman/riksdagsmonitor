# Business Overview: riksdagsmonitor

> Source: full reverse-engineering scan of commit `7013442c` (2026-12-04), updated by a focused scan of the pages, styles, frame and interface languages at commit `418d9609` (2026-12-06, intent `design-overhaul`) and a focused scan of the dashboards, the subscriber gate and the CIA exports at commit `5e114186` (2026-12-08, intent `dashboard-value-review`; rows and sections marked *(2026-12-08)*), and a focused scan of the paused newsroom at commit `418f9b25` (2026-12-14, intent `specialist-agents`; rows and sections marked *(2026-12-14)*). Rows and sections marked *(2026-12-16)* come from the focused scan of the new newsroom at commit `bf9cce72` (intent `article-review`). Governance sections come from the first scan and were not re-verified. Claims come from code, config, and git history unless they are marked **(doc claim)**, meaning the repository's own documentation states them and the code was not verified, or **(hypothesis)**.

## Purpose

Riksdagsmonitor is a public, non-commercial **Swedish political-intelligence website** owned by Hack23 AB under the Apache-2.0 licence. It is served at `riksdagsmonitor.com` (`CNAME`, `package.json` `homepage`). It has two halves:

1. **Interactive transparency dashboards.** Static HTML pages with TypeScript Chart.js and D3 dashboards that visualise data about the Swedish Riksdag (parliament): MPs, parties, committees, ministries, voting, risk scores, seasonal activity, and election cycles. The data comes from the sister project **CIA (Citizen Intelligence Agency, `Hack23/cia`)** as CSV exports.
2. **An autonomous AI "newsroom".** Fourteen scheduled GitHub Agentic Workflows run Claude models (`claude-opus-5.5`; `claude-sonnet-4.6` for translation). They download parliamentary and government documents plus economic context, write structured intelligence-analysis artifacts that a blocking gate validates, then aggregate those artifacts into news articles that are rendered into 14 languages and published as static HTML. *(2026-12-16)* Replaced since 2026-12-15 by a newsroom that the maintainer starts by hand, with specialists and a writer, in English and Swedish; every article is merged by a person (see the initiatives below).

The project also publishes its reusable browser utilities as the npm package `riksdagsmonitor` (theme, chart factory, resilient data loader, CIA loaders, and dashboards).

Since the persona-led redesign (US-0403, commits `c7347f3` to `418d960`, 2026-12-04 to 2026-12-06) the site also has a **Learn** section, an **open-data** page, a **privacy** page and a paid tier: **Subscribe**, **sign-in**, **account** and a **members' area** (weekly briefings, voting histories, committee forecasts, saved searches with email alerts). Article reading, Learn and open data stay free. *(2026-12-08)* Of the 14 dashboards, 4 are free and 10 are for subscribers (`src/browser/dashboards/access-policy.ts`); see Dashboards and Access below. The interface is in 14 languages; articles and lessons are in English and Swedish only.

## Stated Mission and Audience (doc claim)

- Mission: "Strengthen Swedish democracy through systematic transparency" (`README.md`).
- Audiences named in docs and JSDoc: citizens, journalists, researchers, NGOs/policymakers, and corporations (`src/browser/main.ts` `@marketing` tag).
- Positioning: non-partisan with equal treatment of the 8 Riksdag parties, public data only, no ads or tracking. Accounts are optional: "You can read the whole site without an account" (`privacy.html`).
- The freemium model that JSDoc `@business` tags described is now built: a subscription at €9 a month or €90 a year (`subscribe/index.html`, `index.html` subscription band) adds the members' features. Payments run on Stripe and accounts on Supabase (`privacy.html`; the `supabase/functions/` backend was not analyzed in this scan).

## Key Functionality (verified in code)

| Capability | Where it lives | Notes |
|---|---|---|
| Homepage ("What Sweden's parliament decided this week") | `index.html` (one file; `<main>` written by `scripts/generate-homepage/`), `src/browser/home/` | Hemicycle of the 349 seats, "This week in the chamber" (EN and SV lists), record search over `/data/search-index.json`, "How a bill becomes law" steps, subscription band. No dashboards on the homepage any more |
| Dashboard hub | `dashboard/index.html`, `src/browser/cia-entry.ts`, `src/browser/cia/` | *(2026-12-08)* A table of the 14 dashboards in hub order with an Access column (Free or Subscribers), then the hub's framework section ("Seats in the Riksdag") and the older CIA charts under "More charts" |
| 14 dashboards *(2026-12-08)* | 13 `dashboards/*.html` plus `politician-dashboard.html` (hand-maintained), `src/browser/dashboard-framework/`, `src/browser/dashboard-views/`, `src/browser/dashboards/` | Free: Attendance, Close votes, Government alignment, Committee workload (framework view only). Subscribers: Parties, Coalitions, Committees, Ministers, Members (politician), Election cycle, Before the election, Seasonal patterns, Unusual activity, Risk indicators (framework section plus the older "More charts") |
| Subscriber gate *(2026-12-08)* | `src/browser/dashboards/gate.ts`, `access-policy.ts`, `src/browser/members/access.ts` | On a subscriber dashboard, a visitor who is not subscribed sees the name, summary and "What you get" plus Subscribe, Sign in and links to the free dashboards; no chart code or chart data loads |
| AI news articles in English and Swedish | `news/*.html` (1,042 article files, 521 per language), `scripts/render-lib/`, `.github/workflows/news-*.md` | 14 article types (propositions, motions, committee reports, interpellations, week/month/quarter/year ahead, weekly/monthly review, evening analysis, realtime monitor, election cycle, translate). Other interface languages show a note that the article is in English or Swedish. *(2026-12-14)* The Swedish page of an article keeps the English body; only its lead and search metadata come from the Swedish executive brief (`executive-brief_sv.md`). *(2026-12-16)* Articles from 2026-12-15 on have a full Swedish text and five possible types |
| Learn | `learn/index.html`, `learn/<n>-<slug>-{en,sv}.html`, `scripts/generate-learn/` | Five short lessons on how the Riksdag works, each built around a real vote, with questions to discuss |
| Open data and privacy | `open-data/index.html`, `privacy.html`, `privacy_sv.html`, `scripts/generate-content-pages/` | Every CSV with size and download link; what the site keeps about account holders |
| Subscribe, sign-in, account, members' area | `subscribe/`, `sign-in/`, `account/`, `members/**` (generated by `scripts/generate-content-pages/`), `src/browser/billing/`, `src/browser/sign-in/`, `src/browser/members/` | Email-link sign-in (no password), Stripe checkout and portal, data export and account deletion, members' content shown only after an access check. *(2026-12-08)* The voting history of every seated member is a members' file built nightly from the Riksdag open-data API (`scripts/build-members-content/`) |
| Member and minister profiles *(2026-12-08)* | none | No profile page, route, generator or module exists yet; the intent adds them as drill-down destinations |
| Political-intelligence index | `political-intelligence*.html`, `scripts/political-intelligence/` | Catalogue of methodologies and artifact families |
| Machine-readable feeds | `rss*.xml`, `sitemap.xml`, `sitemap*.html`, JSON-LD | SEO with `hreflang` alternates. *(2026-12-15)* RSS in English and Swedish, the 50 newest articles each, with no article text, evidence or version. *(2026-12-16)* Also an article feed for other publications, `feed/v1/`, with text, evidence, version and corrections (US-0210) |
| Daily CIA data refresh | `.github/workflows/update-cia-csv-data.yml` | 03:30 UTC; opens a PR with refreshed CSVs |

Supported interface languages (14): en, sv, da, no, fi, de, fr, es, nl, ar (RTL), he (RTL), ja, ko, zh. Since 2026-12-04 each interface page exists once, in English, and i18next translates it in the browser (`?lang=xx`, saved choice, then browser language; `src/browser/i18n/`). Articles, lessons and the privacy page are content pages in English and Swedish that keep their own language.

## Dashboards and Access *(2026-12-08)*

| # (hub order) | Dashboard (slug, page) | Tier | What the framework section shows today | Data it reads |
|---|---|---|---|---|
| 1 | Attendance (`attendance`, `dashboards/attendance.html`) | Free | Each party's share of votes present in the session; member lookup | `summaries/attendance.csv`, `summaries/attendance-members.csv`, `politician/view_politician_behavioral_trends_sample.csv` |
| 2 | Close votes (`close-votes`) | Free | The session's narrowest votes, smallest margin first | `summaries/close-votes.csv` |
| 3 | Government alignment (`government-alignment`) | Free | Each party's share of votes with the government, session and term | `summaries/government-alignment.csv` |
| 4 | Committee workload (`committee-workload`) | Free | Matters received and reports delivered per committee and year | `summaries/committee-workload.csv` |
| 5 | Parties (`parties`) | Subscribers | Votes cast per party in the chosen year | `party/distribution_annual_party_votes.csv` (+ 4 more for "More charts") |
| 6 | Coalitions (`coalitions`) | Subscribers | How often each pair of parties voted alike (one snapshot) | `party/distribution_coalition_alignment.csv` (+ 6 more) |
| 7 | Committees (`committees`) | Subscribers | Documents per committee in the chosen year | `distribution_annual_committee_documents.csv` (+ 4 more) |
| 8 | Ministers (`ministers`) | Subscribers | Documents and bills per quarter (the export covers one ministry) | `distribution_ministry_effectiveness.csv` (+ 7 more) |
| 9 | Members (`politician`, `politician-dashboard.html`) | Subscribers | Members per risk level; page carries a "Demo data" banner | `politician/view_politician_risk_summary_sample.csv` (+ 5 more) |
| 10 | Election cycle (`election-cycle`) | Subscribers | Votes per year of the chosen term | `election-cycle/view_election_cycle_comparative_analysis_sample.csv` (+ 3 more) |
| 11 | Before the election (`pre-election`) | Subscribers | Fourth quarter before each election, latest against the one before | `pre-election/view_riksdagen_pre_election_quarterly_activity_sample.csv` (+ 1 more) |
| 12 | Seasonal patterns (`seasonal-patterns`) | Subscribers | Votes per quarter of the chosen year | `seasonal/view_riksdagen_seasonal_activity_patterns_sample.csv` |
| 13 | Unusual activity (`anomaly-detection`) | Subscribers | Unusual quarters by kind | `seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv` |
| 14 | Risk indicators (`risk`) | Subscribers | Average risk score per party | `distribution_risk_by_party.csv` (+ member risk summary for "More charts") |

The gate is a **product gate, not data protection** (`access-policy.ts` header): every CSV stays public open data credited to the CIA project, and the open-data page lists them. Only the members' files (voting histories, forecasts) are protected on the server.

## Business Domain and Ubiquitous Language

These terms appear consistently in code and are candidates for Domain Design:

- **Riksdag**: the Swedish parliament. **Regering / Regeringskansliet**: the government offices. **Myndigheter**: government agencies (Statskontoret supplies agency structure and budget data).
- **Ledamot (MP)**: one of 349 current members. **Parti (party)**: the 8 Riksdag parties. **Utskott (committee)**: 15 committees with org codes in `src/browser/cia/sources.ts`.
- **Parliamentary document types** (`doktyp`, normalised in `scripts/mcp-client/document-types.ts`): proposition (government bill), motion, betänkande (committee report), interpellation, fråga (written question), SOU/Ds (inquiries). The stable identifier is `dok_id`.
- **Votering (vote)** and voting group, **anförande (speech)**, **kalendarium (calendar)**, **Lagrådet** (Council on Legislation opinions), **RiR** (Riksrevisionen audit follow-ups, `data/rir-followups.json`).
- **Coalition**: e.g. the Tidö Agreement (176 of 349 seats, **doc claim**), coalition scenarios and mathematics.
- **Risk score / 45 transparency rules / anomaly (Z-score)**: CIA-derived MP and party risk analytics.
- *(2026-12-08)* **Session (riksmöte, `rm`)**: September to August, written `2024/25`; **term**: four sessions between elections; **rebellion**: a member's vote against their party's line (`total_rebellions`); **dashboard tier**: `free` or `subscribers`; **finding**: the sentence built from the numbers that heads a dashboard section; **person id**: the numeric Riksdag person id shared by the CIA exports and the members' voting-history files.
- **Analysis artifact**: a Markdown document such as `swot-analysis.md`, `risk-assessment.md`, `executive-brief.md`, or `synthesis-summary.md`, written per run under `analysis/daily/<date>/<subfolder>/`. Artifacts are grouped into **Families A to D**. **Tier-C** runs need 14 artifacts and single-type runs need 9 (doc claim; enforced by `scripts/agentic/gate-checks/artifact-existence.ts`).
- **PIR (Priority Intelligence Requirement)**: tracked and rolled forward across runs (`scripts/roll-forward-pirs/`, `schemas/pir-status.schema.json`).
- **Article type**: registry in `analysis/article-types.json`, with horizon, lookback, word floor, IMF policy, and workflow per type.
- **Executive brief**: the core article source that is translated into 13 languages.
- *(2026-12-16)* New newsroom: **run** (one start of the workflow), **bundle** (what was collected), **specialist** (an AI role with one subject), **handoff** (a specialist's findings with evidence and confidence), **writer** (the model that makes the article from the handoffs), **gate** (the checks of form and references), **outcome** (ready, dropped or skipped, with the reason).

### Candidate domain entities (input for Domain Design)

| Entity | Evidence |
|---|---|
| Politician/MP, Party, Committee, Ministry | `src/browser/cia/types.ts` (`MPRanking`, `PartyEntry`, `CommitteeEntry`, `MinistryEntry`), CIA CSV contracts in `src/browser/cia/csv-contracts.ts` |
| *(2026-12-08)* DashboardView, DashboardAccess, GateState, AccessResult | `src/browser/dashboard-framework/types.ts`, `src/browser/dashboards/access-policy.ts`, `gate.ts`, `src/browser/members/access.ts` |
| *(2026-12-08)* Member profile and Minister profile (planned) | Data candidates: `view_riksdagen_politician_sample.csv`, `view_riksdagen_politician_experience_summary_sample.csv`, `politician/view_politician_risk_summary_sample.csv`, `view_riksdagen_goverment_role_member_sample.csv`, members' `voting-history/<person id>.json` (see `api-documentation.md` section 7) |
| ParliamentaryDocument (`RiksdagDocument`), Vote, Speech, CalendarEvent | `scripts/types/mcp.ts`, `scripts/mcp-client/methods/` |
| AnalysisRun / AnalysisArtifact / GateResult | `scripts/agentic/`, `analysis/templates/` |
| Article (metadata, language variants, quality score) | `scripts/types/article.ts`, `news/metadata/*.schema.json` |
| ArticleType registry entry | `analysis/article-types.json`, `schemas/article-types.schema.json` |
| EconomicIndicator / context (IMF, World Bank, SCB, Riksbank) | `scripts/imf/`, `scripts/world-bank-*`, `scripts/scb-*` |
| PollingContext, RiR follow-up, PIR status | `schemas/polling-context.schema.json`, `schemas/rir-followups-schema.json`, `schemas/pir-status.schema.json` |
| *(2026-12-16)* Handoff, ArticleOutcome, CallRecord, RunLogRecord, ArticleEvidence | `scripts/newsroom/analyse/handoff.ts`, `outcome.ts`, `scripts/newsroom/shared/types.ts`, `scripts/article-feed/evidence.ts` |
| *(2026-12-16)* Review, Finding with a grade (planned) | none yet; US-0209 in `docs/features/epic-02-newsroom.md` |

## Business Rules Evident in Code

- **Evidence standard**: every analytical claim must cite a `dok_id`, a named actor, a vote count, or a primary-source URL. `scripts/agentic/gate-checks/evidence-citations.ts` enforces this.
- **No stubs**: artifacts containing placeholders (`TODO:`, `AI_MUST_REPLACE`, `[REQUIRED]`) fail the gate (`scripts/agentic/gate-checks/no-stubs.ts`).
- **Two-pass analysis**: a Pass-1 snapshot is compared against Pass-2 to prove improvement (`gate-checks/pass2-evidence.ts`; `analysis/daily/*/*/pass1/` is gitignored).
- **Language parity**: translation validators block missing or partial translations (`scripts/validators/news-translations`, `executive-brief-translations`).
- **Article ordering and SEO** are generated deterministically from artifacts (`scripts/render-lib/aggregator/order.ts`, `seo/`).
- *(2026-12-08)* **One tier list**: a dashboard's tier comes only from `DASHBOARD_ACCESS`; an unknown slug throws. The gate never hides the page's name, summary or "What you get".
- *(2026-12-08)* **No zero for missing data**: a member with no recorded votes is told so, never shown as 0% (attendance view, AC5.3.2); a chart gap is `null`, never 0 (`ChartSeries`).
- *(2026-12-08)* **No legacy column fallbacks**: dashboards read only the columns in `csv-contracts.ts`; a schema change updates the contract and the reader together.
- *(2026-12-16)* **New newsroom**: an article needs at least three specialists, the documents specialist among them (`analyse/article.ts:66-76`); a run may cost at most $4.00, and no call starts that could pass it (`budget/budget-guard.ts`); only live sources and live AI answers may be published (`publish/prepare.ts:39-41`); a person merges every article.

## Scope and Intent So Far (from git history and content)

| Period | Evidence | Interpretation |
|---|---|---|
| 2022-06 to 2022-12 | 15 commits ("Initial commit", "first version") | Placeholder or early static site |
| 2026-01 to 2026-05 | 10,263 commits. Across all of 2026, 4,977 of the 11,203 commits (about 44%) are by `copilot-swe-agent[bot]` | Main build-out: dashboards migrated from JS IIFEs to `src/browser/` TS (legacy purge 2026-04-25, per `vitest.config.js`), agentic newsroom, 14-language rendering, ISMS documentation |
| 2026-02-10 to 2026-06-13 | Committed `news/` articles (935, 1,062, 1,610, 2,480, and 14 per month) and `analysis/daily/` | Newsroom produced and committed content |
| 2026-06 to 2026-11 | 940 commits, mainly dependabot, releases v1.0.98 to v1.0.102, gh-aw and Claude model upgrades | Maintenance mode. No committed content after 2026-06-13 **(open question: is the newsroom paused or publishing elsewhere?)** *(2026-12-14)* Answered by `team.md`: paused on purpose; the restart is US-0206 and US-0207 |
| 2026-12-15 *(2026-12-16)* | Two articles of the new newsroom (#15), then the article feed (#16) | The newsroom has restarted, by hand |

Election focus: much of the content and two root documents (`SwedishElection2026PoliticalAttacks.md`, `media-framing-analysis.md`) target the Swedish general election of September 2026. The `media-framing-analysis.md` review was due 2026-09-20.

## Compliance and Security Context

- Data processed is mostly public. The doc claim is GDPR Art. 6(1)(e/f) and Art. 9(2)(e/g) for political opinions of public officials. Since the members' area (U6 to U8) the site stores end-user personal data for account holders: email address, plan, subscription status and saved searches (`privacy.html`, "What we keep"), with Supabase, Stripe and an email provider as processors. Readers without an account still give none; the browser keeps only the theme and language choice and data caches in `localStorage`.
- The project is documented under the Hack23 ISMS (ISO 27001, NIST CSF 2.0, CIS v8.1, EU CRA self-assessment). Those are document-level claims; see `code-quality-assessment.md` for the documentation assessment.
- AI-generated political content is a reputational and integrity risk area. The repo mitigates it in code through the analysis gate, sanitised rendering, and translation validation, but publishes with no human editor (doc claim: "zero human editors"). *(2026-12-16)* No longer true for the new newsroom: nothing is published until the maintainer merges it. No step checks whether a claim is true or neutral; US-0209 adds that.
- *(2026-12-08)* **Named individuals on dashboards.** The Risk dashboard's "More charts" list real members beside per-rule scores and an "ethics concerns" selection that the code invents with `Math.random()` (`risk-dashboard.ts:236`, `:906`). Showing member-level risk scores is an open question of the intent; the invented values are an integrity and reputational risk whatever is decided.

## Previous Initiative: Professional Design Overhaul (US-0405)

Intent `design-overhaul` (2026-12-06) asked for every public page to match the chosen "Direction A" design: Source Serif 4 headings, Public Sans body text, a white ground, one card grid, one content width, a seamless background, the old `styles.css` rules removed, a tagline in the header, a row of the 14 languages in the footer, and a dark-mode colour for the Subscribe button, with behaviour unchanged and all 14 language variants kept. It was merged with US-0403 in commit `c0bc719` (#3).

What the 2026-12-06 scan found (details in `architecture.md`, Presentation Layer, and `code-quality-assessment.md`, Presentation Layer Findings):

- The Direction A tokens, fonts, frame and page styles exist (`styles/foundation/`) and the frame is on every generated and normalised page, but the legacy stylesheet loaded after them still sets the page body, headings, lists, sections and main width, so most of the page outside the header does not look like Direction A yet.
- The header and footer come from one builder, so the tagline and the language row are one change each, carried to every page by the prebuild.
- 560 older news articles (February to early April 2026) have the pre-Direction-A header and footer and depend entirely on the legacy stylesheet.

## Previous Initiative: Subscriber Value Review of Each Dashboard (US-0106) *(2026-12-08)*

Intent `dashboard-value-review` reviews the 14 dashboards one at a time in hub order: the 4 free dashboards get interface fixes only, and the 10 subscriber dashboards get interface fixes plus added data (plain-language summary, quotable key figures with the data date, a trend or comparison, and drill-down). It adds partly free member and minister profiles as the drill-down destinations of the Members and Ministers dashboards (basics free, stats and voting record for subscribers). The approved design boards are the build reference.

What the 2026-12-08 scan found (details in `architecture.md`, Dashboards Layer, and `code-quality-assessment.md`, Dashboard Findings):

- Every dashboard already renders its main section through one framework (`dashboard-framework/render.ts`) from a small view contract, so the shared board parts (summary box, data date and citation line, drill-down panel, chart states) can be built once in that contract and renderer. The framework has no data date, summary or drill-down today.
- The 10 subscriber pages already sit behind one gate; the 4 free pages have no gate.
- Data support is the main risk: the ballot-level export ends on 2025-02-26 (so ballot-based figures, including all four free dashboards, stop at early 2025), several subscriber views read thin snapshots, and "questions answered on time", "interpellations answered", "latest bills and motions" and "speeches" have no source in the exports (table in `api-documentation.md` section 7).
- No profile code exists. Member basics, figures and roles over time are in the exports; a member's per-vote record is already a server-protected members' file.

## Previous Initiative: Newsroom Restart with Specialist Agents (US-0206, US-0207, US-0208) *(2026-12-14)*

Intent `specialist-agents` restarts the paused newsroom as a TypeScript orchestrator in GitHub Actions that calls the Claude Messages API directly: a collect step (the existing download and fetch CLIs plus the Render-hosted Riksdag MCP server), five Sonnet specialists in parallel (documents; votes and coalitions; economy; outlook and risks; stakeholders), an Opus orchestrator that writes the English article, a quality gate, a Swedish translation of the whole article, one pull request per run, a weekday schedule after three measured runs under $4 each, and one 2026 election analysis. The old gh-aw news workflows stay, with their schedules removed.

What the 2026-12-14 scan found (details in `architecture.md`, Newsroom Layer, and `code-quality-assessment.md`, Newsroom Findings):

- **Collect is reusable as is.** The download CLI already produces one folder per date and type (`analysis/daily/<date>/<type>/` with a manifest and one JSON per document) without any AI, and the MCP client already reaches the Render server directly from a plain Actions job. Economic and calendar collectors write to other folders (`analysis/data/`, `data/`), so "the bundle" is several places today.
- **The old split is by artifact family, not by role.** One Opus agent wrote 23 files in four families plus one file per document. The artifacts can be regrouped by the planned specialists **(hypothesis)**: documents (per-document files, significance, classification), votes and coalitions (coalition mathematics, voter segmentation), economy (the IMF, SCB and Riksbank context), outlook and risks (scenarios, risk, threat, forward indicators), stakeholders (stakeholder perspectives, media framing).
- **Publishing is wider than the order list.** The aggregator needs only the executive brief and then publishes every Markdown file in the folder; stubs are caught by the gate and `validate-article.ts`, not by the aggregator.
- **Swedish today is a brief, not an article.** Translation produced only `executive-brief_<lang>.md`; a translated article body has no sanctioned file and is blocked by the file-ownership validator.
- **The pause is not in the files.** 13 of the 14 news workflows and their compiled `.lock.yml` still declare a schedule.

*(2026-12-15)* This initiative has since been built: the new newsroom is `scripts/newsroom/` with `.github/workflows/newsroom.yml`, started by hand. The old workflows' schedules are gone, and the Swedish article is now a full text in `article.sv.md`.

## Previous Initiative: Article Feed (US-0210) *(2026-12-15)*

Intent `article-feed` adds a machine-readable feed of published articles with their evidence, and signed change notices sent by the deploy, so that the publication Torgny can fetch recent stories.

*(2026-12-16)* It has been built and deployed (#16). What the 2026-12-15 scan found missing now exists: the specialists' findings and the covered period are published in `evidence.json`, each article has a version, and corrections and withdrawals are recorded in `data/article-changes.json`. Two findings still hold:

- **Two kinds of articles.** From 2026-12-15 an article has a full Swedish text and a known set of parts. Older ones have a Swedish lead over the English text and no structured evidence, and 278 of them have pages but no source folder.
- **Two new-style articles are published.** Both were refused by their run, then corrected and translated by hand, so the final text may differ from what the run's evidence supports.

## Current Initiative: Independent Review of Each Article (US-0209) *(2026-12-16)*

Intent `article-review` adds AI reviewers that did not write the article. A cold reader gets only the article. A source reviewer reads it against the collected data and the specialists' evidence. Both report findings graded A, B or C in the pull request and change nothing; an A finding makes the pull request a draft. Once a week, one reader goes through the week's articles for repeated phrases, a change in tone, and uneven treatment of the parties.

What the scan found (details in `architecture.md`, Article Publishing and Deploy Layer, and `code-quality-assessment.md`, Article Review Findings):

- **There is a natural place for the two reviewers** in the analyse job, where everything they need is at hand and the cost of each is recorded without new code.
- **A draft adds less than the story says.** An article is already not published until the maintainer merges it. The draft only prevents a merge by mistake, and the code cannot make drafts today.
- **Several articles share one pull request**, so a serious finding in one holds back all of that date.
- **The source reviewer can check only against what was collected**: summaries, excerpts and short digests, not the full documents or votes.
- **The weekly reading is a separate piece** with no schedule, budget or place for its report yet.
