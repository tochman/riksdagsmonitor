# Build Instructions: the newsroom with specialist agents

Upstream: the five units' `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md` under `construction/<unit>/code-generation/`.

## What is built

The newsroom itself is TypeScript that GitHub Actions starts with `npx tsx`; it has no compile step. What has to build is the site, because unit U5 changed the page renderer and the aggregator that every article page goes through.

## Prerequisites

- Node 26 (`.nvmrc`; CI uses 26) and npm, and `git`.
- About 4 GB of free memory for the full test run with coverage.
- No secret, key or local service. `ANTHROPIC_API_KEY` is needed only by the analyse job on GitHub, never for a build or a test.

## Install

```bash
npm ci
```

The newsroom's own jobs install with `npm ci --ignore-scripts`.

## Check types and lint

```bash
npx tsc --noEmit -p tsconfig.scripts.json
npx tsc --noEmit -p tsconfig.browser.json
npx eslint .
```

`eslint .` also reads the git-ignored folder `.cache/` when a machine has one. A fresh checkout, as in CI, does not. On a machine with leftovers there, use `npx eslint . --ignore-pattern '.cache/**'`.

## Build the site

```bash
npm run build
```

The prebuild step renders every article again and then runs `vite build`, which writes `dist/`.

**The prebuild writes to tracked files**: pages under `news/`, `profiles/`, `learn/` and others, and `analysis/daily/**/article.md`, mostly with new time stamps. Commit them only on purpose, and always name the paths when committing.

## Check the build

- The command ends with exit code 0.
- `dist/index.html` and `dist/news/` exist.
- `git diff` on archived pages shows time stamps only.

## Troubleshooting

| Problem | What to do |
|---|---|
| `render-articles.ts` stops and names an article's folder | The article cannot be rendered, for example because `article.sv.md` has a different number of headings from the English article. Correct or remove that article. |
| The test run ends for lack of memory | Use `npm run test:coverage`, which gives Node 4 GB, and close other programs. |
| A newsroom step says `NEWSROOM_RUN_DIR` is missing | Set it to an empty folder outside the repository. The workflow does this itself. |
