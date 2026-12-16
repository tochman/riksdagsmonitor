# Build Instructions: article feed (US-0210)

## Setup

1. Use Node 26, as CI does. Node 22.23 also works.
2. Run `npm ci` in a checkout of `feat/us-0210-article-feed`.

No environment variables, keys or local services are needed. Notifications stay off without `FEED_SUBSCRIBERS`.

## Build

```bash
npm run build
```

This prepares the pages, builds `dist/`, and ends by writing the feed to `dist/feed/v1`. To write only the feed into an existing `dist/`:

```bash
npx tsx scripts/build-article-feed.ts
```

## Check the result

- The last line says `Article feed: 520 articles in dist/feed/v1`. The number grows with each new article.
- `dist/feed/v1/index.json` exists, and `dist/feed/v1/articles/` holds one file per article.

## Troubleshooting

- **Hundreds of tracked files change after a build.** That is how this build works: pages get new build times. Do not commit them with other work.
- **The newest articles are missing from the feed.** `data/news-articles.json` is refreshed by the full build. Run `npx tsx scripts/extract-news-metadata.ts` before building only the feed.
- **The build stops on `evidence.json` or `data/article-changes.json`.** The message names the file and the fault. A faulty feed is never deployed.
