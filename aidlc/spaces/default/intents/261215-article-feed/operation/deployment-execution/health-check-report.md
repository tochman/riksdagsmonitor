# Health Check Report: article feed (US-0210)

The site was healthy a few minutes after the deploy of 2026-12-15 at 21:44 UTC. Each address was fetched once, from the maintainer's computer.

| Address | Status | Time |
|---|---|---|
| `/` | 200 | 0.38 s |
| `/news/` | 200 | 0.66 s |
| `/rss.xml` | 200 | 0.40 s |
| `/sitemap.xml` | 200 | 0.53 s |
| `/account/` | 200 | 0.35 s |
| `/members/` | 200 | 0.43 s |
| `/feed/v1/index.json` | 200 | not measured |

`/api/*` is not forwarded to Supabase yet, so sign-in and the members area do not work on this address. That was so before this deploy and belongs to US-0906.

This is a check at one moment. Nothing watches the feed continuously yet; that is the subject of the next step, Observability Setup.
