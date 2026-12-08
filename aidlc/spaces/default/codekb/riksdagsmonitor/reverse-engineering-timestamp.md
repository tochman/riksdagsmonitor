# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-06
- Commit: 418d96093858c2b8689ea61f419ffc44a1be436b
- Intent: design-overhaul (US-0405 professional design overhaul; depth Standard)
- Store status before run: UNVERIFIED (full scan of `./` by intent legacy-discovery at commit `7013442c`, 2026-12-04, fingerprint `unknown`); breadth: focused scan of the pages, styles, page frame and interface languages
- Performed by: developer agent alone (collaborators off), covering both the scan and the synthesis
- Scan handoff: `aidlc/spaces/default/intents/261206-design-overhaul/inception/reverse-engineering/developer-scan.md`
- Write behaviour: focused merge. Prose from the 2026-12-04 full scan is kept outside the re-scanned area; sections and rows marked *(2026-12-06)* come from this run. Because the earlier deep coverage could not be re-verified, its analyzed path `./` is now recorded under `shallow.paths`.
- Working tree note: the scan read files as they are on disk. The working tree held an uncommitted prebuild run (about 1,043 regenerated `news/*.html` files and fresh `og:updated_time` stamps on generated pages); none of the analyzed paths below is a news file, but several generated pages differ from `HEAD` by their timestamps.

### Previous runs

- 2026-12-04, commit `7013442c526d635cef025a1adf1f30262429c29c`, intent legacy-discovery, full scan of `./` at Comprehensive depth.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: design-overhaul
fingerprint: fa97771a0666c360ae5145bd436ec11a07baf8cc
analyzed:
  paths:
    - styles.css
    - styles/foundation/
    - i18n/
    - index.html
    - privacy.html
    - dashboard/index.html
    - dashboards/attendance.html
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
  components:
    - Static Site Pages
    - Direction A Design Foundation
    - Legacy Site Stylesheet
    - Shared Page Frame
    - Interface Translation Layer
    - Direction A Homepage
    - Public Content Pages
    - Account and Members Pages
shallow:
  paths:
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
    - dashboards/
    - dashboard/
    - .github/agents/
    - .github/skills/
    - scripts/prompts/
    - scripts/build-dashboard-pages.snapshot/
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
    - src/browser/dashboard-framework/
    - src/browser/dashboard-views/
    - src/browser/shared/analytics/
    - src/browser/cia/
    - src/browser/dashboards/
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
    - politician-dashboard.html
    - political-intelligence.html
    - sitemap.html
    - supabase/functions/
    - vite.config.js
    - package.json
    - tests/design-foundation/
    - tests/public-pages/
    - cypress/e2e/
```
