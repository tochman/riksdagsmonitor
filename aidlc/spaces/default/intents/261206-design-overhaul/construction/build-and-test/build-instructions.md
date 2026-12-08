# Build Instructions: US-0405 design overhaul

How to build Riksdagsmonitor with the Direction A design, from a clean checkout of the `wip/persona-ui-redesign` branch.

## Prerequisites

- Node from `.nvmrc`, and npm.
- Chrome or Chromium, for Cypress and the Lighthouse batch.
- About 2 GB of free memory for the coverage run (`NODE_OPTIONS=--max-old-space-size=4096` is set by the script).
- No secrets or environment variables are needed for the build or the tests. The subscriber gate and the members' area call `/api/*` at run time; the tests stub those calls.

## Install

```bash
npm ci
```

This installs the pinned dev dependencies, including `lighthouse` 13.7.0 (exact) added by U9.

## Build

```bash
npm run build
```

`npm run build` runs three phases:

1. `prebuild`: optimises images, copies vendor fonts and Mermaid, builds the search index and dashboard summaries, renders every article, and generates the news indexes, sitemaps, political-intelligence, content, Learn and home pages, RSS and `sitemap.xml`. It then normalises the frame on every static page, adds translations, checks the interface texts (`check-interface-text.ts`, which fails the build on a copy-rule breach) and fixes `hreflang`.
2. `build`: `vite build` emits the static pages and bundles into `dist/`.
3. `postbuild`: copies RSS, `sitemap.xml`, `cia-data/`, `manifest.json` and the search index into `dist/`.

The build rewrites committed generated pages (articles, news indexes, Learn, sitemaps and similar). Expect timestamp-only changes (`og:updated_time`, `article:modified_time`, `dateModified`) on every regenerated page. After U9's header change, older generated news pages also lose their hidden hero-banner markup the first time they are rebuilt.

## Verify the build

- The build log ends with `[static-pages] emitted 1086 HTML page(s)` and `[sw-build-id] emitted dist/sw.js`.
- `find dist -name '*.html' | wc -l` prints 1089.
- `ls dist/cia-data` lists the CSV folders. If it is missing, `postbuild` did not run: a bare `vite build` leaves it out, and the dashboard Cypress specs and `tests/dashboard-bundle-integrity.test.ts` then fail.

## Preview

```bash
npx vite preview --port 4173
```

Cypress expects the preview on port 4173. The Lighthouse batch starts its own server (port 4174 by default, `--port` to change it).

## Troubleshooting

- **`check-interface-text.ts` fails the prebuild**: a text in `src/browser/i18n/locales/en.json` under a key group listed in `i18n/text-rules.json` `checkedKeys` breaks a copy rule. Fix the English text, then its 13 translations.
- **Dashboards show no data in preview**: `dist/cia-data` is missing; run the full `npm run build` (with `postbuild`), not `vite build` alone.
- **Port 4173 already in use**: stop the other `vite preview`, or Cypress will test a stale build.
