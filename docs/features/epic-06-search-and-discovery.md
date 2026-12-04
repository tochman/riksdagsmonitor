# Epic 06: Search and discovery

How people and search engines find the site's pages: sitemaps, the RSS feed, language alternates and structured data.

**Stories:** US-0601 to US-0603

**Status (2026-12-04):** ✅ Done (3 of 3 stories done)

---

**US-0601: Sitemaps** ✅ Done, Released in v0.0.1

- **As a** visitor or search engine
- **in order to** find every page
- **I would like to** have an HTML sitemap and `sitemap.xml`
- **Epic:** 06 Search and discovery
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given the build, when it runs, then `sitemap.html`, `sitemap_sv.html` and `sitemap.xml` list every page and article
- **Notes:** Regenerated in `prebuild`.
- **Dependencies:** None.

**US-0602: RSS feed** ✅ Done, Released in v0.6.4

- **As a** reader
- **in order to** follow new articles in my feed reader
- **I would like to** subscribe to an RSS feed
- **Epic:** 06 Search and discovery
- **Priority:** Low
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given the build, when it runs, then `rss.xml` lists the latest articles
- **Notes:** None.
- **Dependencies:** US-0204.

**US-0603: Language alternates and structured data** ✅ Done, Released in v0.9.10

- **As a** search engine
- **in order to** show the right page and a rich result
- **I would like to** read `hreflang` alternates, Open Graph tags and JSON-LD on every page
- **Epic:** 06 Search and discovery
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given any page, when `fix-hreflang` runs, then its alternates are consistent and Norwegian uses `nb`
  - [x] Given an article, when it renders, then it carries NewsArticle and BreadcrumbList structured data
- **Notes:** Browser-translated pages point their alternates at `?lang=` addresses (US-0503).
- **Dependencies:** None.
