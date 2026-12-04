# Code Structure: riksdagsmonitor

> Snapshot: commit `7013442c`, 27,591 tracked files. Components are described in `component-inventory.md`; the quality and freshness verdicts on documentation are in `code-quality-assessment.md`. This file maps **where things are**.

## Repository Composition

The repo is mostly generated content. Hand-written code is a small fraction.

| Area | Tracked files | Nature | Hand-written? |
|---|---:|---|---|
| `analysis/` | 14,058 | 13,724 AI-generated daily artifacts plus methodology, templates, data, and registries | Partly (methodologies, templates, READMEs, `article-types.json`) |
| `news/` | 6,142 | Rendered article HTML (14 languages), metadata JSON, aggregated `article.*.md` | No (generated) |
| `docs/` | 5,567 | TypeDoc site (`docs/api/`), coverage report, test results, Cypress and dependency reports, 2 ADRs, 2 READMEs | Only `docs/adr/`, `docs/API_README.md`, `docs/JSDOC_README.md` |
| `scripts/` | 565 | Build, CI, data, and render tooling (541 code files, about 80.7k lines) | Yes |
| `tests/` | 256 | Vitest suites (249 test files) | Yes |
| `.github/` | 201 | Workflows, agentic sources, prompts, Copilot agents (25), skills (92) | Yes (lock files compiled) |
| `cia-data/` | 151 | CIA CSV payloads, refresh scripts, manifests, READMEs | Data synced; scripts hand-written |
| Root HTML/XML | 71 | `index*`, `politician-dashboard*`, `political-intelligence*`, `sitemap*`, `rss*` (14 languages each) | `index*` and `politician-dashboard*` partly hand-edited; the rest generated |
| `dashboards/`, `dashboard/` | 141 | Standalone dashboard pages, 14 languages each | Generated from `index*.html` |
| `js/` | 116 | 4 classic scripts plus 112 vendored libraries (`js/lib/`) | 4 files |
| `src/` | 50 | Browser TypeScript (about 15.4k lines) | Yes |
| `public/`, `images/` | 150 | Static assets, service worker, manifest | Yes and assets |
| Other root files | about 60 | Configs and 35 Markdown documents | Yes |

## Source Tree (hand-written code)

```text
src/browser/
  main.ts                 # entry for index*.html, dashboards/*.html, politician-dashboard*.html
  cia-entry.ts            # entry for dashboard/index*.html
  lazy-loader.ts          # IntersectionObserver lazy dashboard loading
  shared/                 # npm "riksdagsmonitor" core: theme, logger, dom-utils, data-loader,
                          #   safe-storage, fallback-ui, error-boundary, chart-factory, global-libs,
                          #   register-globals(-bootstrap), types
  cia/                    # CIA contracts, sources, csv-utils/validator, data-loader, visualizations,
    loaders/              #   election-predictions, i18n-translations, dashboard-init, types
                          #   per-panel loaders (overview, parties, top10, voting, committees,
                          #   election, ministries, demographics, documents, risk)
  dashboards/             # 12 dashboards: coalition-loader, coalition-dashboard, election-cycle,
                          #   party, committees, seasonal-patterns, pre-election, anomaly-detection,
                          #   ministry, risk, politician, stats-loader
  ui/back-to-top.ts
js/                       # classic scripts: theme-init, theme-toggle, back-to-top, chart-init
public/                   # sw.js, js/ (copies of js/back-to-top, js/theme-toggle), robots, manifest
scripts/
  *.ts (about 100 top-level CLIs, many are thin shims re-exporting a same-named folder)
  mcp-client/             # JSON-RPC MCP client: transport/, methods/, config/, riksmote/, error-classification/
  parliamentary-data/     # downloader core, enrichment/, fetch-tasks/, persistence/, mcp-retry-queue/
  download-parliamentary-data/  # CLI implementation behind the shim
  fetch-calendar/         # MCP calendar with riksdagen.se scraper fallback
  imf/ imf-fetch/         # IMF client (transport, parsers, indicators) and fetch CLI
  statskontoret/          # Statskontoret client
  agentic/                # analysis gate: gate-checks/ (22 checks), gate-shared/, artifact-inventory
  analysis-reader/        # reads artifacts for aggregation/indexing
  render-lib/             # article rendering: aggregator/ (order, seo/, cleaning/, reader-guide),
                          #   markdown/ (unified pipeline, sanitize schema, mermaid), chrome/, i18n
  generate-news-indexes/  # news index pages (constants, helpers, template)
  political-intelligence/ # political-intelligence_*.html generator with i18n/
  rss/ sitemap-xml/ sitemap-html/  # feed and sitemap generators
  normalize-static-html-chrome/    # header/footer normalisation across static HTML
  validators/             # article/, mermaid-diagrams/, news-translations/, executive-brief-translations/
  data-transformers/      # content labels, helpers, policy constants
  types/                  # shared script types: article, content, editorial, language, mcp
  roll-forward-pirs/      # PIR carry-over across runs
  translation-dictionary/ # committee, party, political-term dictionaries
  committees-dashboard/ coalition-dashboard/  # helper modules for the legacy IIFE dashboards
  backfill-lib/ rewrite-article-metadata/ audits/
  prompts/v2/             # older prompt library (Markdown)
  build-dashboard-pages.snapshot/  # snapshot fixtures for the Python page builder
tests/                    # Vitest (mirrors scripts/ subfolders) plus tests/setup.ts and helpers/
cypress/                  # e2e/ (22 specs incl. dashboards-per-chart/), support/, fixtures/
schemas/                  # JSON Schemas: article-types, pir-status, polling-context, rir-followups, cia/
data/                     # runtime-state JSON (news-articles index, polling, RiR, retry queue, glossary)
                          #   plus data/cia/ and data/cia-exports/ (legacy CIA copies)
.github/
  workflows/              # 25 standard .yml, 14 news-*.md sources, 14 compiled .lock.yml, README
  actions/                # news-prewarm, news-resolve-inputs (composite)
  prompts/                # 00-07 news-generation contract modules, ext/, seo-metadata-contract
  aw/                     # gh-aw lock data, ECONOMIC_DATA_CONTRACT.md, SANDBOX_COMMIT_HANDOFF.md
  agents/ skills/         # Copilot persona agents (25 files) and skills (92 SKILL.md)
```

## File Classification (hand-written code)

| Category | Examples | Approx. count |
|---|---|---:|
| Model/Entity (types, schemas, contracts) | `src/browser/cia/types.ts`, `src/browser/cia/csv-contracts.ts`, `scripts/types/*.ts`, `schemas/*.json` | about 25 |
| Controller/Handler (entry points, CLIs) | `src/browser/main.ts`, `cia-entry.ts`, top-level `scripts/*.ts` shims | about 105 |
| Service/UseCase | `scripts/parliamentary-data/`, `scripts/render-lib/aggregator/`, `scripts/agentic/gate-checks/`, dashboards | about 300 |
| Repository/DAO (data access) | `src/browser/shared/data-loader.ts`, `src/browser/cia/loaders/`, `scripts/mcp-client/`, `scripts/imf/`, `scripts/*-client.ts` | about 70 |
| Utility/Helper | `src/browser/shared/dom-utils.ts`, `scripts/html-utils.ts`, `scripts/*/helpers/` | about 40 |
| Configuration | `vite.config.js`, `vitest.config.js`, `tsconfig.*.json`, `eslint.config.js`, `knip.json`, `typedoc.json`, `scripts/mcp-client/config/` | about 20 |
| Middleware | none (no server) | 0 |
| Test | `tests/**` (249), `cypress/e2e/**` (22) | 271 |
| Migration | none (no database); data backfill CLIs (`backfill-*.ts`, `rewrite-article-metadata.ts`) act as content migrations | about 6 |
| Static/Asset | `styles.css`, `styles/`, `images/`, `public/` | about 160 |
| i18n dictionaries | `*-i18n.ts`, `translation-dictionary-*.ts`, `src/browser/cia/i18n-translations.ts` | about 25 |

## Code Patterns

- **Shim plus bounded-context folder.** A historical monolith `scripts/X.ts` was split into `scripts/X/` while `X.ts` re-exports the public API so that existing tests and callers keep working. Examples: `mcp-client.ts`, `imf-client.ts`, `statskontoret-client.ts`, `download-parliamentary-data.ts`, `generate-political-intelligence.ts`. This was applied consistently in the 2026-05 refactors (#2580, #2581).
- **Lazy dashboard registry.** `main.ts` declares `{ containerId, loader }` entries; `lazy-loader.ts` imports them on intersection. Chart libraries are registered as globals once (`register-globals.ts`).
- **Barrel exports** for the npm package (`src/browser/shared/index.ts`). `chart-factory` is kept out of the barrel deliberately.
- **Resilient fetch.** Retry with linear-multiplied backoff, an ordered fallback URL list, and a `localStorage` cache with quota eviction (`shared/data-loader.ts`). The MCP client has its own retry, timeout, and session modules.
- **Deterministic rendering.** Unified/remark/rehype with an explicit sanitise schema; ordering and SEO are derived from artifact content.
- **Gate checks as pure functions.** Each `gate-checks/*.ts` returns `GateCheckResult[]` and has a matching test in `tests/agentic/gate-checks/`.
- **i18n as TypeScript dictionaries** keyed by language code (14 languages), not JSON or ICU files.
- **ISMS-flavoured JSDoc.** Module headers carry `@module`, `@intelligence`, `@business`, `@marketing`, plus ISMS and GDPR notes, and TypeDoc renders them.

## Documentation Map

The repository holds four documentation layers with different audiences. Line counts are from `wc -l`; dates are the last git commit per file. Freshness verdicts are in `code-quality-assessment.md`, Documentation Quality.

### Layer 1: Root project and governance documents (35 Markdown files, about 44k lines)

| Group | Files | Documents | Apparent audience |
|---|---|---|---|
| Entry and onboarding | `README.md` (551), `CONTRIBUTING.md` (228), `CODE_OF_CONDUCT.md` (114), `SECURITY.md` (264), `LICENSE` | Product pitch, quick start, stack summary, documentation index | Public visitors, contributors |
| Current-state architecture set ("C4 plus diagrams") | `ARCHITECTURE.md` (2,347, v2.6), `DATA_MODEL.md` (3,006), `FLOWCHART.md` (1,159), `STATEDIAGRAM.md` (1,410), `MINDMAP.md` (779), `SWOT.md` (1,090) | System architecture, data entities, process flows, state machines, capability mind map, strategic SWOT | Architects, ISMS auditors |
| Future-state architecture set | `FUTURE_ARCHITECTURE.md` (2,480, v3.0), `FUTURE_DATA_MODEL.md`, `FUTURE_FLOWCHART.md`, `FUTURE_STATEDIAGRAM.md`, `FUTURE_MINDMAP.md`, `FUTURE_SWOT.md`, `FUTURE_SECURITY_ARCHITECTURE.md`, `FUTURE_THREAT_MODEL.md`, `FUTURE_WORKFLOWS.md` (about 12.4k lines total) | Roadmap 2026 to 2037 ("AGI-powered democratic intelligence"); no code counterpart | Strategy and ISMS |
| Security and compliance | `SECURITY_ARCHITECTURE.md` (3,507), `THREAT_MODEL.md` (3,515), `CRA-ASSESSMENT.md` (853), `BCPPlan.md` (1,034), `End-of-Life-Strategy.md` (511), `FinancialSecurityPlan.md` (314) | ISO 27001 / NIST / CIS mapping, STRIDE threat model, EU CRA conformity, business continuity, EoL policy, funding and cost security | ISMS auditors, compliance |
| Engineering process | `WORKFLOWS.md` (1,890, v7.6), `TESTING.md` (852), `RELEASE_PROCESS.md` (520), `TRANSLATION_GUIDE.md` (907), `LABELS.md` (523) | CI/CD reference, test strategy, release with attestations, 14-language rules, GitHub labels | Developers, maintainers |
| Newsroom contract | `Article-Generation.md` (1,749) | Canonical data, analysis, article, HTML, and S3 contract; partly generated (`npm run check:docs` regenerates and diffs it) | Agent and pipeline maintainers |
| AI-agent catalogues | `AGENTS.md` (1,043), `SKILLS.md` (1,756) | Catalogue of 24 Copilot agents and 91 skills (the directory READMEs are named as source of truth) | Copilot users and agents |
| Political analysis outputs at the root | `SwedishElection2026PoliticalAttacks.md` (979), `media-framing-analysis.md` (726) | Election-2026 influence-operations analysis and media framing analysis | Readers and researchers; content, not engineering docs |
| Stale report | `PROJECT_DELIVERY_SUMMARY.txt` | AI task report dated 2025-01-20 about JSDoc header enhancement | None current |

### Layer 2: Agent and automation documentation (`.github/`)

- `.github/workflows/README.md` plus the 14 `news-*.md` agentic workflow sources (each about 350 lines of prompt and config; `news-translate.md` is 627)
- `.github/prompts/` (00 to 07 plus `ext/`, `seo-metadata-contract.md`; about 2.8k lines): the binding news-generation contract imported by every news workflow
- `.github/aw/ECONOMIC_DATA_CONTRACT.md`, `SANDBOX_COMMIT_HANDOFF.md`
- `.github/agents/` (24 agents plus README) and `.github/skills/` (92 skills plus README, `gh-aw-README.md`): Copilot personas and skill packs (ISMS, journalism, political science, gh-aw)
- `.github/copilot-instructions.md` (308), `.github/copilot-mcp.README.md`
- Audience: AI agents first, maintainers second.

### Layer 3: Analysis knowledge base (`analysis/`, hand-maintained parts)

- `analysis/README.md` (919): artifact taxonomy and on-disk layout
- `analysis/methodologies/` (23 files, about 13.4k lines): political risk, SWOT, threat, classification, style guide, OSINT tradecraft, synthesis, IMF and World Bank mappings, and others
- `analysis/templates/` (40 files): one template per artifact type
- `analysis/imf/`, `analysis/worldbank/`, `analysis/statskontoret/`, `analysis/data/`, `analysis/reference/` (ISMS adaptations), `analysis/weekly|monthly/README.md`, `analysis/audits/` (including a 15,898-line generated `headers-footers-inventory.md`)
- `analysis/article-types.json`: article type registry (machine-read)
- `scripts/prompts/v2/` (9 files, last changed 2026-03 to 2026-04): an older prompt library, apparently superseded by `.github/prompts/` (**hypothesis**)
- Audience: the AI analysts (agents) as working instructions. These documents are executable policy for the newsroom.

### Layer 4: Generated and reference documentation

- `docs/api/` (TypeDoc, about 3.2k files), `docs/coverage/` (about 1.2k), `docs/test-results/` (about 1.2k), `docs/cypress/`, `docs/dependencies/`, `docs/index.html`: regenerated on release ("docs: update documentation for vX" commits) and served at `riksdagsmonitor.com/docs/`
- `docs/API_README.md` (TypeDoc landing readme), `docs/JSDOC_README.md` (older JSDoc-era readme)
- `docs/adr/0001-adopt-imf-data-alongside-world-bank.md`, `docs/adr/0002-modular-prompts-and-single-pr-runs.md`: the only ADRs (2)
- Data-folder READMEs: `cia-data/README.md`, `cia-data/ANALYSIS_SUMMARY.md`, `cia-data/IMPLEMENTATION_SUMMARY.md`, `cia-data/ministry/README.md`, `cia-data/seasonal/README.md`, `data/cia/ministry/README.md`, `schemas/cia/README.md`, `news/metadata/README.md`

### Generated content that looks like documentation but is product output

`analysis/daily/**` (about 12k Markdown files) and `news/**` are the newsroom's product, not documentation of the code. Treat them as data when analysing documentation relevance.
