# Epic 02: Newsroom

An automated newsroom that writes analysis articles about the Riksdag's and the Government's work. Scheduled GitHub agentic workflows download the source documents, write the analysis under `analysis/daily/`, pass an automatic quality check and turn the result into articles in English and Swedish. The newsroom has been paused on purpose since June 2026; the archive stays online.

**Stories:** US-0201 to US-0205

**Status (2026-12-04):** ✅ Done (5 of 5 stories done; newsroom paused since June 2026)

---

**US-0201: Articles on parliamentary documents** ✅ Done, Released in v0.3.0

- **As a** citizen
- **in order to** understand what parliament is working on
- **I would like to** read articles on new committee reports, government bills, motions and interpellations
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given new documents from the Riksdag's open data, when a newsroom workflow runs, then each article type arrives as its own pull request
  - [x] Given an article, when it is published, then every claim links to its source, such as a `dok_id` or a recorded vote
- **Notes:** Sources come through the `riksdag-regering` MCP server, with economic context from IMF, SCB and the World Bank.
- **Dependencies:** US-0203.

**US-0202: Periodic reviews and outlooks** ✅ Done, Released in v0.0.1

- **As a** reader
- **in order to** follow parliament over time
- **I would like to** read evening analyses, real-time pulses, weekly and monthly reviews, and week, month, quarter and year outlooks
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the schedule, when a periodic workflow runs, then it publishes the review or outlook for that period
- **Notes:** The real-time monitor came first (v0.0.1); the week-ahead and weekly reviews followed in v0.3.0 and the year ahead in v0.8.69.
- **Dependencies:** US-0203.

**US-0203: Analysis pipeline and quality gate** ✅ Done, Released in v0.8.51

- **As a** maintainer
- **in order to** publish only well-sourced analysis
- **I would like to** have every article pass an automatic quality check before it is written
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the analysis files for a date, when the analysis gate runs, then an incomplete or unsourced analysis stops the article from being written
  - [x] Given the methodologies and templates in `analysis/`, when the agent writes an analysis, then it follows them
- **Notes:** See `Article-Generation.md` for the full pipeline.
- **Dependencies:** US-0301.

**US-0204: Article rendering** ✅ Done, Released in v0.8.55

- **As a** reader
- **in order to** read the analysis comfortably
- **I would like to** get each article as an accessible web page in English and Swedish
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given an analysis, when `render-articles` runs, then it writes `news/<date>-<slug>-en.html` and `-sv.html` with a table of contents, sources and structured data
  - [x] Given an English article with a Swedish version, when I switch language, then I land on the Swedish version
- **Notes:** Articles in the other 12 languages were removed in December 2026 (US-0502).
- **Dependencies:** US-0203.

**US-0205: News list with filters and search** ✅ Done, Released in v0.0.1

- **As a** reader
- **in order to** find articles on a topic
- **I would like to** filter the news list by type and topic, sort it and search it
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the news list, when I choose a type, a topic or a sort order, then the list updates and the address keeps my choices
  - [x] Given a search term, when I type it, then only matching articles are shown
- **Notes:** The list became one page filtered by the chosen language in US-0504.
- **Dependencies:** US-0204.
