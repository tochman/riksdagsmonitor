# Build instructions: US-0106 dashboard value review

These steps build the site with all 17 units of this work (the dashboard framework, the profile pages and the 14 rebuilt dashboards).

## Prerequisites

- **Node.js:** the version in `.nvmrc`; npm as shipped with it.
- **Dependencies:** `npm ci` from the project root. This work adds no dependency.
- **Data:** the CIA exports under `cia-data/` as committed. The build reads only local files; no network access is needed.
- **Environment:** no secrets or environment variables are needed to build or test. `NODE_OPTIONS` is set by the npm scripts that need more memory.

## Build

```bash
npm run build
```

- `prebuild` runs the 23-step chain in `package.json`. The steps this work relies on:
  - `scripts/build-dashboard-summaries.ts` writes the prepared files under `cia-data/summaries/` (one per dashboard part, each under 1 MB) and `cia-data/summaries/data-dates.json`. A bad record fails the build, naming the person id or the file and column.
  - `scripts/generate-content-pages.ts` writes the 373 profile pages under `profiles/members/` and `profiles/ministers/`, reports how many it wrote, and fails on a record it cannot render, naming the person id.
  - `scripts/check-interface-text.ts` fails the build when an interface text is missing in any of the 14 languages.
- `vite build` bundles `src/browser/main.ts`; each dashboard page loads its framework views lazily (`loadFrameworkView`).
- `postbuild` copies `cia-data/` (including the prepared summaries) into `dist/`.

## Verify the build

- The command exits 0.
- `dist/dashboards/*.html` and `dist/politician-dashboard.html` reference a hashed `/assets/js/main-*.js` bundle.
- `dist/cia-data/summaries/` holds the prepared files, none larger than 1 MB.

## Preview

```bash
npx vite preview --port 4173 --strictPort      # free visitor, used by Cypress
node builds/local-subscriber-preview.mjs        # port 4180, every visitor counts as a subscriber
```

Stop both when done.

## Troubleshooting

- **A prepared file fails the build:** the message names the export, the column or the person id. Fix the export or the module in `scripts/build-dashboard-summaries/modules/`, never the check.
- **`check-interface-text` fails:** a key is missing in one of `src/browser/i18n/locales/*.json`; add it in all 14 files.
- **Out of memory in tests:** use the npm scripts, which set `NODE_OPTIONS`.
- **Port 4173 in use:** an earlier preview is still running; stop it first (`--strictPort` refuses another port on purpose).
