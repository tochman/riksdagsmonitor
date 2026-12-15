# Functional Design Questions: U2 `u2-bundle-collector`

Upstream: `inception/units-generation/unit-of-work.md` (U2), `unit-of-work-story-map.md` (FR1.1 to FR1.7, FR8.1, FR9.2), `inception/requirements-analysis/requirements.md`, `inception/domain-design/components.md` (BundleCollector, DataBundle, DocumentSet).

Settled without a question:
- **Subfolders (OQ2)**: the run writes under the existing names `propositions`, `motions`, `committeeReports` and `interpellations` (each used by about 40 earlier runs), and `election-cycle` for the election run, so the news index and existing URLs line up.
- **Wake-up**: the MCP server is woken with the same `tools/list` probe as today's pre-warm action, up to 6 tries 20 seconds apart (FR1.5).
- **Run date**: the run folder is `analysis/daily/<run date>/`, the day the run starts in Europe/Stockholm time.

## Q1. A specialist reads at most 30,000 tokens (U1 limits). What happens when one document type has more new documents in the window than fit, for example hundreds of motions in October?

A. Keep the documents that fit, ranked by the downloader's existing significance score; list the left-out ones by id and title in the bundle, and note the count in the run log (Recommended)
B. Keep the newest documents that fit, with the rest listed by id and title
C. Split the type into several articles
X. Other (please specify)

[Answer]: A

## Q2. When the maintainer starts a run by hand with a date, which documents does it cover?

A. The window that a scheduled run on that date would cover (Tuesday to Friday: the day before; Monday: Friday to Sunday) (Recommended)
B. Only the documents published on that date
C. From that date up to today
X. Other (please specify)

[Answer]: A

## Q3. Where does the election run get the result and seat changes?

A. Download val.se's published result files for the 2026 Riksdag election, kept as they are in the bundle with their address and download time (Recommended)
B. The maintainer puts the result file in the repository before the run
C. Take seat numbers from the Riksdag's member data (data.riksdagen.se) instead of val.se
X. Other (please specify)

[Answer]: A

## Q4. Where does the election run get the government formation?

A. From Riksdag documents and votes since election day: the speaker's proposal and the prime minister vote (statsministeromröstning), and the government statement, through the Riksdag MCP server (Recommended)
B. From a short text the maintainer writes and passes when starting the run
C. Both: Riksdag documents, plus an optional note from the maintainer
X. Other (please specify)

[Answer]: A
