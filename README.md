# Riksdagsmonitor

[![License](https://img.shields.io/github/license/Hack23/riksdagsmonitor)](LICENSE)
[![npm](https://img.shields.io/npm/v/riksdagsmonitor.svg)](https://www.npmjs.com/package/riksdagsmonitor)

Riksdagsmonitor ([riksdagsmonitor.com](https://riksdagsmonitor.com)) is an open-source website that explains what happens in Sweden's parliament, the Riksdag. It shows how parties and members vote, what they propose and how that changes over time. Every claim links back to the official record, such as a Riksdag document ID (`dok_id`) or a recorded vote.

The project is non-partisan, collects no personal data from visitors and runs no ads.

## Contents

- [Status](#status)
- [What is on the site](#what-is-on-the-site)
- [How it works](#how-it-works)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Releases and deployment](#releases-and-deployment)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## Status

As of December 2026:

- The site and its dashboards are live and maintained. Dependency updates, releases and the nightly data refresh continue.
- The automated newsroom has been paused on purpose since June 2026, so no new articles are being published.
- Articles are in English and Swedish. The interface is translated in the browser into 14 languages.

**Where it is going.** The next version is planned as a calmer, more explanatory site:

- A neutral, explanatory tone instead of the current "political intelligence" framing.
- Fewer, deeper articles.
- Written for three audiences: citizens and voters, journalists and researchers, and teachers and students.

It stays open source, so anyone can run it themselves, with paid analysis offered on top. The redesign has not been built yet. The `FUTURE_*.md` documents describe an older roadmap and will be rewritten with it.

## What is on the site

| Page | What it shows |
|------|---------------|
| [Home](https://riksdagsmonitor.com/) | Current coalition status and dashboards on elections, party performance, committees, voting patterns and seasonal activity |
| [Dashboard](https://riksdagsmonitor.com/dashboard/index.html) | Interactive charts built from Citizen Intelligence Agency data: party performance, influential MPs, voting heat maps, risk alerts |
| [News](https://riksdagsmonitor.com/news/index.html) | Analysis articles on committee reports, government bills, motions and interpellations, plus weekly and monthly reviews (archive; paused since June 2026) |
| [Political intelligence](https://riksdagsmonitor.com/political-intelligence.html) | The methodologies behind the analysis, with links to their sources in this repository |
| [Sitemap](https://riksdagsmonitor.com/sitemap.html) | Every page, plus [`sitemap.xml`](https://riksdagsmonitor.com/sitemap.xml) and [`rss.xml`](https://riksdagsmonitor.com/rss.xml) |

Pages are static HTML, meet WCAG 2.1 AA, and load every script from the site itself rather than a third-party CDN.

## How it works

The site is built from two kinds of public data.

**Dashboards: Citizen Intelligence Agency (CIA) data.** [CIA](https://github.com/Hack23/cia) is a separate open-source platform that collects Swedish political data from 1971 onward. A nightly workflow ([`update-cia-csv-data.yml`](.github/workflows/update-cia-csv-data.yml)) copies its published CSV exports into [`cia-data/`](cia-data/), and the dashboards in [`src/browser/`](src/browser/) draw their charts from those files.

**News: the Riksdag's and Government's open data.** The newsroom is a set of scheduled GitHub agentic workflows. For each article:

1. An AI agent downloads source documents through the `riksdag-regering` MCP server, along with economic context from IMF, SCB and the World Bank.
2. It writes analysis files under `analysis/daily/<date>/`, following the methodologies and templates in [`analysis/`](analysis/).
3. An automatic quality check, the analysis gate, must pass before any article is written.
4. Scripts turn the analysis into an article and render it as HTML in English and Swedish.
5. Each article type arrives as its own pull request.

[`Article-Generation.md`](Article-Generation.md) describes the full pipeline, and [`WORKFLOWS.md`](WORKFLOWS.md) covers every workflow.

## Repository layout

| Path | Contents |
|------|----------|
| `index.html`, `*.html` | Static pages; the interface is translated in the browser (`src/browser/i18n/`) |
| `src/browser/` | TypeScript for the dashboards and shared browser code |
| `scripts/` | Build, data, rendering and validation scripts (TypeScript, run with `tsx`) |
| `tests/` | Vitest unit and contract tests |
| `cypress/` | Cypress end-to-end tests |
| `cia-data/` | CSV exports from CIA, refreshed nightly |
| `analysis/` | Newsroom methodologies, templates and generated analysis |
| `news/` | Generated article pages |
| `dashboard/` | Dashboard pages |
| `.github/workflows/` | CI, release, deploy and newsroom workflows |
| `.github/agents/`, `.github/skills/` | GitHub Copilot agents and skills used by the newsroom |

## Getting started

Requirements: Node.js 26 or later, npm 10 or later, and Git.

```bash
git clone https://github.com/Hack23/riksdagsmonitor.git
cd riksdagsmonitor
npm ci
npm run dev        # dev server at http://localhost:8080
```

Production build:

```bash
npm run build      # runs the prebuild steps, then writes dist/
npm run preview    # serves dist/ at http://localhost:4173
```

The prebuild step regenerates article pages, news indexes, sitemaps and RSS, so expect generated files to change after `npm run build`.

## Testing

```bash
npm test                # Vitest unit tests
npm run test:coverage   # with coverage
npm run lint            # ESLint
npm run e2e             # build, preview, then run Cypress
npm run cypress:open    # Cypress, interactive
npm run htmlhint        # HTML validation
```

Coverage must stay at or above 80% for lines and statements and 70% for functions and branches (see `vitest.config.js`). CI runs the unit tests, type checks, lint, HTML validation, CodeQL and dependency review on every pull request. [`TESTING.md`](TESTING.md) has the details.

## Releases and deployment

- **Releases:** the maintainer runs [`release.yml`](.github/workflows/release.yml) by hand with a version number. It builds, tests, attaches an SBOM and SLSA build provenance, publishes the GitHub Release and the npm package, and updates the documentation on GitHub Pages.
- **Production:** the site is hosted on AWS S3 behind CloudFront. A release does not deploy it. The maintainer runs [`deploy-s3.yml`](.github/workflows/deploy-s3.yml) separately, which builds the site, syncs it to S3, clears the CloudFront cache and checks the live site afterwards. GitHub Pages serves as the backup mirror.

See [`RELEASE_PROCESS.md`](RELEASE_PROCESS.md).

### npm package

The shared browser utilities (theme, chart factory, data loader, CIA dashboard modules) are published as [`riksdagsmonitor`](https://www.npmjs.com/package/riksdagsmonitor):

```bash
npm install riksdagsmonitor
```

## Documentation

**Start here**

- [`docs/FEATURES.md`](docs/FEATURES.md): features grouped into epics, with stories and their status
- [`ARCHITECTURE.md`](ARCHITECTURE.md): system architecture, plus the December 2026 documentation review
- [`Article-Generation.md`](Article-Generation.md): how the newsroom produces articles
- [`WORKFLOWS.md`](WORKFLOWS.md): all GitHub Actions workflows
- [`TESTING.md`](TESTING.md): test setup and conventions
- [`CONTRIBUTING.md`](CONTRIBUTING.md): how to contribute

**Design and data**

- [`DATA_MODEL.md`](DATA_MODEL.md), [`FLOWCHART.md`](FLOWCHART.md), [`STATEDIAGRAM.md`](STATEDIAGRAM.md), [`MINDMAP.md`](MINDMAP.md), [`SWOT.md`](SWOT.md)
- [`TRANSLATION_GUIDE.md`](TRANSLATION_GUIDE.md): how the 14 interface languages and the English and Swedish content work
- [`cia-data/README.md`](cia-data/README.md): the CIA data files

**Security and compliance**

- [`SECURITY.md`](SECURITY.md): how to report a vulnerability
- [`SECURITY_ARCHITECTURE.md`](SECURITY_ARCHITECTURE.md), [`THREAT_MODEL.md`](THREAT_MODEL.md), [`CRA-ASSESSMENT.md`](CRA-ASSESSMENT.md)
- The project is run under the public [Hack23 ISMS](https://github.com/Hack23/ISMS-PUBLIC).

**Automation**

- [`AGENTS.md`](AGENTS.md) and [`SKILLS.md`](SKILLS.md): the GitHub Copilot agents and skills

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. In short: work on a branch, write a failing test before the change, run `npm test` and `npm run lint`, sign your commits, and open a pull request.

## License

Copyright 2008–2026 Hack23 AB. Licensed under the [Apache License 2.0](LICENSE).
