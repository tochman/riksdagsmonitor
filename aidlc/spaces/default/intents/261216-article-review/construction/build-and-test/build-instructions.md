# Build Instructions: Independent Review of Each Article (US-0209)

## Setup

1. Use Node 26, as CI does. Node 22.23 also works.
2. Run `npm ci` in a checkout of `feat/article-review`.

No environment variables, keys or local services are needed for the build and the tests. Only a real run needs the Claude key, and that is in the GitHub environment `newsroom`.

## Build

The newsroom code has no build step: the workflows run it directly with `tsx`. What must hold is that it type-checks and that the entry files start.

```bash
npx tsc --noEmit -p tsconfig.scripts.json
npx tsc --noEmit -p tsconfig.browser.json
```

This work changes nothing in the site. To see that the site still bundles without touching `dist/`:

```bash
npx vite build --outDir builds/site-check
```

The full build is `npm run build`. CI runs it on every pull request.

## Check the result

- Both type checks end without output.
- `npx tsx scripts/newsroom/weekly-review.ts` without settings ends at once with `NEWSROOM_RUN_DIR is not set` and makes no call.
- The bundle check ends with exit code 0.

## Troubleshooting

- **Hundreds of tracked files change after `npm run build`.** That is how the full build works: pages get new build times. Do not commit them with this work.
- **A test says that a guide is missing, empty or too long.** The reviewers' guides are in `scripts/newsroom/review/guides/`.
- **A test says that the storage hosts differ.** `STORAGE_HOSTS` must be the same in `newsroom.yml` and `newsroom-weekly-review.yml`.
