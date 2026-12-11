# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-08
- Commit: 5e1141860464b7215e1f0afc279873f4404ce7df
- Intent: dashboard-value-review (US-0106 subscriber value review of each of the 14 dashboards, with partly free member and minister profiles; depth Standard)
- Store status before run: STALE (focused scan by intent design-overhaul at commit `418d9609`, 2026-12-06); breadth: focused scan of the dashboard pages, the dashboard framework and views, the older dashboard modules, the subscriber gate, the dashboard summaries step and the shape of the CIA exports
- Performed by: developer agent alone (collaborators off), covering both the scan and the synthesis
- Scan handoff: `aidlc/spaces/default/intents/261208-dashboard-value-review/inception/reverse-engineering/developer-scan.md`
- Write behaviour: focused merge. Prose from the earlier runs is kept outside the re-scanned area; sections, rows and notes marked *(2026-12-08)* come from this run. The 2026-12-06 analyzed paths could not be re-verified by this run, so they are now recorded under `shallow.paths` together with the earlier shallow paths.
- Working tree note: the scan read files as they are on disk. Only AI-DLC record files were uncommitted at the time; none of the analyzed paths differed from `HEAD`. Data files were read by header line, row count and targeted searches, never opened whole.

### Previous runs

- 2026-12-06, commit `418d96093858c2b8689ea61f419ffc44a1be436b`, intent design-overhaul, focused scan of the pages, styles, page frame and interface languages (fingerprint `fa97771a0666c360ae5145bd436ec11a07baf8cc`).
- 2026-12-04, commit `7013442c526d635cef025a1adf1f30262429c29c`, intent legacy-discovery, full scan of `./` at Comprehensive depth.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: dashboard-value-review
fingerprint: 42b7cce76f66e31992839964c89eeee81932b5d3
analyzed:
  paths:
    - dashboards/
    - dashboard/
    - politician-dashboard.html
    - src/browser/dashboards/
    - src/browser/dashboard-framework/
    - src/browser/dashboard-views/
    - src/browser/cia/csv-contracts.ts
    - src/browser/members/access.ts
    - src/browser/members/gate.ts
    - scripts/build-dashboard-summaries/
    - scripts/build-dashboard-summaries.ts
    - cia-data/
  components:
    - Dashboard Pages and Hub
    - Subscriber Access Gates
    - Dashboard Framework and Views
    - Dashboard Chart Modules
    - Dashboard Summaries Builder
    - CIA Data Exports
shallow:
  paths:
    - styles.css
    - styles/foundation/
    - i18n/
    - index.html
    - privacy.html
    - learn/index.html
    - subscribe/index.html
    - account/index.html
    - sign-in/index.html
    - members/index.html
    - members/voting-history/index.html
    - src/browser/frame/
    - src/browser/i18n/
    - src/browser/home/
    - src/browser/main.ts
    - src/browser/i18n-entry.ts
    - src/browser/cia-entry.ts
    - src/browser/shared/theme.ts
    - scripts/render-lib/chrome.ts
    - scripts/render-lib/chrome/header.ts
    - scripts/render-lib/chrome/footer.ts
    - scripts/render-lib/chrome/frame-text.ts
    - scripts/generate-homepage/render.ts
    - scripts/generate-learn/render-index.ts
    - scripts/i18n-static-pages.ts
    - scripts/normalize-static-html-chrome/modern/migrate.ts
    - scripts/normalize-static-html-chrome/targets.ts
    - scripts/copy-vendor-fonts.ts
    - ./
    - analysis/daily/
    - analysis/weekly/
    - analysis/monthly/
    - analysis/data/
    - analysis/imf/
    - analysis/worldbank/
    - analysis/statskontoret/
    - analysis/reference/
    - analysis/audits/
    - analysis/metadata-backfill/
    - analysis/schemas/
    - news/
    - .github/agents/
    - .github/skills/
    - scripts/prompts/
    - scripts/build-dashboard-pages.snapshot/
    - scripts/build-members-content/
    - scripts/coalition-dashboard/
    - scripts/coalition-dashboard.ts
    - scripts/committees-dashboard/
    - scripts/committees-dashboard.ts
    - scripts/load-cia-stats.ts
    - styles/
    - images/
    - public/images/
    - .devcontainer/
    - .zap/
    - learn/
    - members/
    - open-data/
    - privacy_sv.html
    - src/browser/billing/
    - src/browser/members/
    - src/browser/sign-in/
    - src/browser/news/
    - src/browser/shared/analytics/
    - src/browser/cia/
    - scripts/generate-homepage/
    - scripts/generate-learn/
    - scripts/generate-content-pages/
    - scripts/normalize-static-html-chrome/
    - scripts/render-lib/chrome/head.ts
    - scripts/interface-text/
    - scripts/shared/theme-init.ts
    - scripts/backfill-translated-chrome.ts
    - scripts/strip-legacy-chrome-script-tags.ts
    - scripts/fix-hreflang.ts
    - scripts/generate-news-indexes/template/
    - political-intelligence.html
    - sitemap.html
    - supabase/functions/
    - vite.config.js
    - vitest.config.js
    - package.json
    - tests/design-foundation/
    - tests/public-pages/
    - tests/dashboard-framework/
    - tests/dashboard-views/
    - tests/dashboard-summaries/
    - tests/members/
    - cypress/e2e/
```
