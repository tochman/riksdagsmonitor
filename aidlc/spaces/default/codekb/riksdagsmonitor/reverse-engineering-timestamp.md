# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-04
- Commit: 7013442c526d635cef025a1adf1f30262429c29c
- Intent: legacy-discovery (scope: bugfix plan "legacy-discovery-analysis"; depth Comprehensive)
- Store status before run: NO_STORE (first scan); breadth: full scan of `./`
- Performed by: developer agent alone (collaborators off), covering both the scan and the synthesis
- Scan handoff: `aidlc/spaces/default/intents/261204-legacy-discovery/inception/reverse-engineering/developer-scan.md`
- Coverage note: the whole repository was enumerated. Hand-written code, configuration, workflows, and documentation were analysed. Generated content trees (AI analysis output, rendered news, per-language page copies) were assessed at directory level and are listed under `shallow.paths`. Dependency, build-output, vendored, generated-report, and AI-DLC folders were left out unopened and are not recorded below.

## Scope of Analysis

```yaml
scope_version: 1
kind: full
intent: legacy-discovery
fingerprint: unknown
analyzed:
  paths:
    - ./
  components:
    - Browser Shared Library
    - CIA Data Library
    - Homepage Dashboards
    - CIA Intelligence Dashboard Entry
    - Classic Browser Scripts
    - Static Site Pages
    - MCP Riksdag Client
    - Parliamentary Data Downloader
    - Economic and Agency Data Clients
    - CIA Data Sync
    - Analysis Gate
    - Analysis Knowledge Base
    - Article Aggregator and Renderer
    - Site Index Generators
    - Content Validators
    - Vite Build Plugins
    - Agentic Newsroom Workflows
    - CI and Release Pipelines
    - Copilot Agents and Skills Catalog
    - Test Suites
    - Project Documentation Portfolio
    - Legacy and Orphan Scripts
shallow:
  paths:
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
```
