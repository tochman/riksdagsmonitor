# Performance Design: Netlify hosting (US-0906)

Designs `../nfr-requirements/performance-requirements.md` (NFR6, NFR8), using the tools in `../nfr-requirements/tech-stack-decisions.md`. The build steps move into the new workflow only, with no shared composite action, because `deploy-s3.yml` is no longer used by us (`nfr-design-questions.md` Q2, Q5).

## Job layout and time budgets

| Job | Runs when | Timeout | Work |
|---|---|---|---|
| `build` | Every push to `main` and every manual start | 90 minutes (NFR6.1) | Check out, Node 26, `npm ci`, `npm run build`, copy `docs/` and `js/` into `dist/`, check the Mermaid runtime, bake the CIA statistics, minify, then upload `dist/` as the `site-dist` artifact |
| `deploy` | After `build`, once the maintainer approves `production` | 30 minutes (NFR6.3) | Download `site-dist`, install the CLI from its lockfile, pre-flight token check, draft upload, draft probe, publish, verify, production probe, summary |

- **NFR6.2**: the approval wait happens between the two jobs. `build` has no environment, so its timeout covers only the build.
- **NFR6.4**: `site-dist` is kept for 1 day. If the maintainer approves later than that, the download fails with "artifact not found". The maintainer then re-runs the whole run, or starts a manual run on `main` (Q3).

## Build steps

The steps are those `deploy-s3.yml` runs today. They are copied into the new workflow, and the workflow's opening comment says so (Q2, Q5):

1. `npm ci` with the npm cache from `actions/setup-node`.
2. `npm run build`.
3. `cp -r docs dist/docs` and `cp -r js/* dist/js/`.
4. `test -f dist/js/lib/mermaid/mermaid.esm.min.mjs`, which fails the build when the Mermaid runtime is missing.
5. `npx tsx scripts/bake-stats-html.ts dist cia-data/extraction_summary_report.csv`.
6. `npx tsx scripts/minify-dist.ts dist`.

`netlify.toml` keeps the same chain as its `command`, as documentation (FR3.1). Its comment changes to say the site is built in GitHub Actions by the new workflow and that Netlify builds are stopped.

## Upload efficiency

`netlify deploy --no-build --dir dist --json` hashes every file and uploads only the files Netlify does not already hold. After the first deploy, a typical merge sends only the changed pages and assets, not all 1,870 files (NFR6.3).

## Cost (NFR8)

- **NFR8.1**: builds are stopped in the Netlify site settings, which the setup document lists, and `--no-build` is always passed, so Netlify spends no build minutes.
- **NFR8.2**: the `deploy` job never runs `npm run build`.

## Not designed

- No page-speed target (requirements Q5).
- No cache tuning: the existing `netlify.toml` cache headers stay as they are.

## Sources

- `../nfr-requirements/performance-requirements.md`, `../nfr-requirements/tech-stack-decisions.md`.
- `nfr-design-questions.md`: Q2, Q3, Q5.
- `.github/workflows/deploy-s3.yml`, `netlify.toml`.
