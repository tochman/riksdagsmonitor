# Epic 03: Political intelligence and methodology

The methods behind the analysis, published openly so readers can check how a conclusion was reached. The methodologies and templates live in `analysis/`, and the political intelligence page explains them with links to their sources in this repository.

**Stories:** US-0301 to US-0302

**Status (2026-12-04):** ✅ Done (2 of 2 stories done)

---

**US-0301: Published analysis methodologies** ✅ Done, Released in v0.8.7

- **As a** researcher
- **in order to** check how an analysis was made
- **I would like to** read the methodologies and templates the newsroom follows
- **Epic:** 03 Political intelligence and methodology
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the `analysis/methodologies/` folder, when I open it, then each methodology describes its method, sources and limits
  - [x] Given an article, when I follow its methodology link, then I reach the method it used
- **Notes:** The planned move to a neutral, explanatory tone (US-0404) will rewrite parts of these texts.
- **Dependencies:** None.

**US-0302: Political intelligence page** ✅ Done, Released in v0.8.52

- **As a** reader
- **in order to** understand the analysis framework
- **I would like to** see the methodologies explained on one page in English or Swedish
- **Epic:** 03 Political intelligence and methodology
- **Priority:** Low
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given `political-intelligence.html` and `political-intelligence_sv.html`, when I open either, then it explains each methodology and links to its source file
- **Notes:** The page keeps a static Swedish copy; it is not translated in the browser.
- **Dependencies:** US-0301.
