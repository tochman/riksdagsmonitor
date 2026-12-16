## Developer Code Scan Results

Focused scan for US-0210 (`article-feed`), depth Minimal. Files were read at commit `3febb0f3ce63c6601f0ec26e14c8206dcd46ddd6` (HEAD). The work will be built on `origin/main` (`3f45a81a13`), which is ahead; facts marked **[origin/main]** come only from there. No tests, builds or project programs were run.

### Scan Coverage

- **Analyzed deeply**:
  - `scripts/newsroom/analyse.ts`, `scripts/newsroom/collect.ts`
  - `scripts/newsroom/analyse/`, `scripts/newsroom/publish/`, `scripts/newsroom/bundle/`, `scripts/newsroom/shared/`
  - `scripts/newsroom/run-log/run-log.ts`, `scripts/newsroom/run-log/journal.ts`
  - `scripts/newsroom/translate/translator.ts`, `types.ts`, `front-matter.ts`, `check.ts`
  - `scripts/render-lib/article-pages.ts`, `article-translation.ts`, `article.ts`, `newsroom-dates.ts`
  - `scripts/render-lib/aggregator/aggregate.ts`, `order.ts`, `sources-appendix.ts`, `per-document.ts`, `frontmatter.ts`, `pipeline.ts`, `cleaning/link-rewriting.ts`
  - `scripts/aggregate-analysis.ts`, `scripts/render-articles.ts`, `scripts/extract-news-metadata.ts`, `scripts/generate-rss.ts`, `scripts/rss/`, `scripts/minify-dist.ts`
  - `.github/workflows/newsroom.yml`, `netlify.toml`, `package.json`, `vite.config.js`
- **Skimmed only**:
  - the rest of `scripts/newsroom/` (`budget/`, `claude/`, `collect/`, `tools/`, the other `run-log/` files, `translate/{figures,glossary,prompt}.ts`)
  - the rest of `scripts/render-lib/` (aggregator `seo/`, `reader-guide*`, other `cleaning/`, `jsonld.ts`, `constants.ts`, `url-helpers.ts`)
  - `.github/workflows/deploy-netlify.yml`, `scripts/probe-mermaid.sh`, the Netlify part of `RELEASE_PROCESS.md` **[origin/main]**
  - `scripts/vite-plugin-static-pages.js`, `data/news-articles.json`, `news/`, `analysis/daily/` (names and counts), `tests/`, `supabase/functions/` (webhook signature only)
- **Left out**:
  - `node_modules/`, `dist/`, `builds/`, `docs/api/`, `docs/coverage/`, AI-DLC's own folders

### Packages Found

- `riksdagsmonitor` — npm package and static site — TypeScript (ESM), HTML — the only package; there are no workspaces.
- `scripts/newsroom/` — internal module — TypeScript — the new newsroom: collect, analyse, translate, publish.
- `scripts/render-lib/` — internal module — TypeScript — builds `article.md` and the article pages.
- `scripts/rss/` — internal module — TypeScript — the RSS feeds.

### Build System

- **Type**: npm scripts with `tsx`, then Vite 8.
- **Config Files**: `package.json`, `vite.config.js`, `vitest.config.js`, `tsconfig*.json`, `netlify.toml`.
- **Build Dependencies** (`prebuild`, in order, the parts that concern articles): `aggregate-analysis --all` → `render-articles --all --lang all` → `generate-news-indexes` → `extract-news-metadata` → `generate-sitemap-html` → … → `generate-rss` → `generate-sitemap` → page clean-up steps → `check-interface-text` → `fix-hreflang --write`.
  - `vite build` empties `dist/`, copies `public/`, and its static-pages plugin copies only `.html` files from the page sets.
  - `postbuild` copies `rss.xml`, `rss_*.xml`, `sitemap.xml`, `cia-data`, `manifest.json` and `data/search-index.json` into `dist/`. Any other generated file outside `public/` is not deployed. `data/news-articles.json` is therefore not on the live site.
  - `minify-dist.ts` changes only `.html`, `.css`, `.js` and `.mjs`.
  - `aggregate-analysis` logs a failing folder and goes on; `render-articles --all` ends with exit code 1 when a page fails.

### APIs Discovered

- Static output — `rss.xml`, `rss_sv.xml` — 2 feeds, the 50 newest items each. Title, description, link and date; no body, evidence or version.
- Static output — NewsArticle JSON-LD in each article page (`scripts/render-lib/jsonld.ts`), with `isBasedOn` links.
- Build file — `data/news-articles.json` — one entry per page and language; committed, not deployed.
- Internal file contracts — `bundle.json`, `<type>/documents.json`, `context/<name>.json`, `run-log.json`, `handoffs/<type>/<role>.json` — handed between workflow jobs as artifacts.
- Outbound change notifications — none. The only HMAC code is `supabase/functions/_shared/billing/webhook-signature.ts`, which checks incoming Stripe webhooks (Deno, Web Crypto).

### Frameworks & Libraries

- tsx — 4.23.15 — runs the scripts; Node 26 or later
- Vite — 8.3.6 — site build
- `@anthropic-ai/sdk` — 1.20.0 — the newsroom's Claude calls
- unified, remark, rehype — 11.x — Markdown to HTML
- gray-matter — 4.0.3 — front matter
- ajv, ajv-formats — 8.20.0, 3.0.1 — JSON Schema checks, already a dev dependency
- Vitest — 5.1.0; Cypress — 16.5.0

### Test Coverage

- **Test Directories**: `tests/newsroom/` (89 files with fixtures), `tests/workflows/`, `tests/render-lib/`, `tests/generate-rss.test.ts`, `tests/rss-leaf-modules.test.ts`, `tests/vite-config-page-sets.test.ts`.
- **Test Frameworks**: Vitest, Cypress.
- **Coverage Config**: present in `vitest.config.js` (80/80/70/70). `scripts/newsroom/` counts. `extract-news-metadata.ts`, `generate-rss.ts`, `rss/index.ts` and `minify-dist.ts` are excluded.
- `tests/workflows/newsroom.test.ts` pins the exact steps, environment, hosts, permissions, artifact names and 90-day retention of `newsroom.yml`.
- `tests/render-lib/archive-pages.test.ts` compares older pages with stored copies, so a change to the shared rendering of older articles fails it.
- No test by file name for `deploy-netlify.yml`, `netlify.toml`, `extract-news-metadata.ts` or `minify-dist.ts`.

### Code Quality Indicators

- **Linting**: ESLint flat config (`eslint.config.js`), `any` is an error; Knip and HTMLHint.
- **CI/CD**: `quality-checks.yml`, `javascript-testing.yml`, `newsroom.yml`, and `deploy-netlify.yml` **[origin/main]**.
- **Documentation**: every newsroom module has a header naming its story and requirements.

### Technical Debt Signals

- `data/news-articles.json`: `url` is empty for the pages `render-lib` makes, because `extract-news-metadata.ts:126` reads `mainEntityOfPage['@id']` while `jsonld.ts:197` writes a plain string. In the copy committed on **[origin/main]**, 571 of 1,035 entries have no url, `keywords` is a list in 559 and a string in 476 (the type says string), and the two articles of 2026-12-15 are missing.
- `dateModified` is the time of the build (`render-lib/article.ts:602`), and `generated_at` in `article.md` is too. Neither shows that an article's content changed.
- `BASE_URL` in `render-lib` and `rss` is `https://riksdagsmonitor.com`; the live site is `https://riksdagsmonitor.netlify.app`.
- Article types have two spellings: `committeeReports` (21 folders) and `committee-reports` (8) **[origin/main]**.
- Possible fault, read from the workflow and not checked on the live site **[origin/main]**: the deploy job's sparse checkout has no `netlify.toml`, and nothing puts it, `_headers` or `_redirects` in `dist/`. The headers and redirects in `netlify.toml` may then not apply to the deploy.

## Handoff Summary

- **Intent-relevant finding**: the evidence behind an article exists during the run but is never published.
  - Each specialist's handoff holds findings with a statement, a confidence and evidence (source, excerpt, url): `scripts/newsroom/analyse/handoff.ts:33-60`. The `url` comes from the data bundle, never from the model's reply.
  - It is written to `<run folder>/handoffs/<type>/<role>.json` "for debugging; nothing reads it" (`analyse/files.ts:39`, `analyse/article.ts:93`). It survives only in the workflow artifacts `newsroom-analyse` and `newsroom-publish`, for 90 days.
  - The covered period (`window.start`, `window.end`) is in the same position: in `bundle.json` and the run log, not in the repository.
- **Risks / follow-up**:
  - **Excerpts are not verified in the handoff.** The model copies them, and the handoff keeps them without comparing them with the document. `analyse/originals.ts` **[origin/main]** does compare them, but only to choose quotations for the translator.
  - **Only `.md` files can be published.** `PUBLISHED_FILE` (`analyse/outcome.ts:149`) refuses `.json`, `publish/article.ts:67` checks it again, and `listPublished` (`analyse/files.ts`) throws on any unknown file in the article folder. `isAllowedPath` (`publish/paths.ts:46`) allows any file below `analysis/daily/<date>/<type>/` and the two pages, and stops the job for anything else.
  - **A `.json` file in an article folder changes the article.** Top-level and `documents/` JSON files are listed in `article.md` (`aggregator/sources-appendix.ts`) and on the page with its JSON-LD (`article-pages.ts:65`), also for new articles.
  - **The publish step demands an exact rebuild.** `article.md` must come out the same as in the analyse job apart from `generated_at`, or the article is left out (`assembly-differs`, `publish/article.ts:95`).
  - **People correct articles after the run.** The pull request text tells the maintainer to edit the part files and `article.sv.md`. The two articles published so far **[origin/main, PR #15]** were refused by run 49580956348, then corrected and translated by hand. They have no published handoffs, and run evidence may not match their final text.
  - **No article has a version, correction or withdrawal state**, and nothing records what the previous deploy contained. Publishing again for the same date and type replaces the folder and both pages.
  - **Old and new articles differ.** Newsroom rules start at `2026-12-15` (`newsroom-dates.ts:11`). Before that, the Swedish page is the English body with a Swedish lead, and no structured evidence exists. 278 English pages have no source folder at all (February to April 2026), five slugs have a month and no day, and some names do not follow the pattern.
  - **The deploy job is closed [origin/main].** It can reach only GitHub, npm and Netlify hosts, checks out only `tools/netlify-cli` and `scripts/probe-mermaid.sh`, and installs no project dependencies. A notice to another host needs a new egress entry, code and a secret there.
  - **Not every merge is deployed [origin/main].** A run stops as "Superseded" when a newer commit is on `main`, a waiting run can be replaced, and a rollback is a manual restore in Netlify that runs no workflow. The publish step comes before the production probe, so a deploy can be live in a run that then fails.
  - **No CORS headers** are set in `netlify.toml`.
