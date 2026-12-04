# Build Instructions: Documentation Changes

This change edits, deletes and archives documents only (C1). No code, page, workflow or generated tree changes, so the build is verified by the checks CI runs on code, not by producing the site.

## Prerequisites

- Node.js `>=26` and npm, as `package.json` `engines` asks. This run used Node v22.23.5 and npm 10.9.9; `npm ci` warned about the engine and the suite still passed.
- `git`, `grep`, `xargs` and `ls` for the document checks.
- Run every command from the repository root.

## 1. Install dependencies

```bash
npm ci --no-audit --no-fund
```

- Installs the locked dependencies into `node_modules/` (786 packages, about 16 s).
- Changes no tracked file. Confirm with `git status --porcelain`.

## 2. Environment

- No environment variables, secrets or local services are needed for the checks below.
- `npm run test:coverage` sets `NODE_OPTIONS='--max-old-space-size=4096'` itself.

## 3. Build verification (what CI runs on code)

```bash
node ./node_modules/typescript/bin/tsc --project tsconfig.browser.json --noEmit
node ./node_modules/typescript/bin/tsc --project tsconfig.scripts.json --noEmit
npx eslint . --ignore-pattern '.claude/**'
```

- The two `tsc` commands are the type checks in `javascript-testing.yml`. Pass: exit code 0.
- The lint command is `npm run lint` (`quality-checks.yml`) without the local, uncommitted `.claude/` folder. Pass: exit code 0, no errors.
  - Plain `npm run lint` fails locally while `.claude/` holds the AI-DLC tooling (127 errors in `.claude/hooks` and `.claude/tools`). CI never sees that folder.

## 4. Site build (not run for this change)

```bash
npm run build
```

- `prebuild` regenerates tracked files: the article-types block in `Article-Generation.md`, news indexes, sitemaps, RSS and translated page chrome. Running it rewrites the working tree.
- None of its inputs changed in this work, so it was not run. `deploy-s3.yml` and `release.yml` run it on the maintainer's dispatch.

## 5. Troubleshooting

- **`EBADENGINE` warning on `npm ci`:** the local Node is older than 26. Install Node 26 to match CI; the warning alone does not stop the install.
- **Lint errors under `.claude/`:** use the `--ignore-pattern '.claude/**'` form above, or lint only tracked files.
- **Out-of-memory in Vitest:** use the npm scripts, which set `NODE_OPTIONS` for you.
