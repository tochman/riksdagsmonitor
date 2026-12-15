# Functional Design Questions: U5 `u5-publish-workflow`

U5 is the `publish` job and the newsroom's GitHub Actions workflow. It takes the finished articles, makes their English and Swedish pages and opens one pull request for the maintainer (FR5.3, FR6.2, FR7.1 to FR7.5, FR8.1 to FR8.5, FR10.2, FR10.3).

Facts these questions build on:

- The site build assembles and renders every article again, also the archived ones. Today the aggregator publishes every Markdown file in an article's folder, not only those in its order list.
- A run can be started again for the same date, and its articles then have the same addresses as the first run's.
- The repository `tochman/riksdagsmonitor` does not let GitHub Actions open pull requests today (the setting "Allow GitHub Actions to create and approve pull requests" is off). Pull requests opened with GitHub's built-in token do not start the other workflows by themselves.
- The Netlify deploy waits for "Quality Checks" on `main` and for the maintainer's approval, so every merged article is checked again before it reaches the site.
- Pull request #8, open since 2026-12-14, adds acceptance criteria to US-0206 and US-0207 that were written after this work's requirements were approved.

## Q1. [Product owner] Which articles does the rule "publish only the files in the order list" apply to?

A. Articles dated 2026-12-15 or later; archived articles stay as they are (Recommended)
B. All articles; parts of archived articles disappear at the next build
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] What happens when a run makes an article for a date and type that already has one?

A. The new article replaces the old one: in that date's open pull request if there is one, otherwise in a new pull request (Recommended)
B. The new article is left out, and the run's summary says why
X. Other (please specify)

[Answer]: A

## Q3. [Maintainer] How does the publish job get permission to open the pull request?

A. GitHub's built-in token, after the maintainer turns the setting on; the publish job checks the new pages itself before it opens the pull request (Recommended)
B. A personal access token stored in the `newsroom` environment; the repository's checks then run on the pull request, and the token must be renewed
X. Other (please specify)

[Answer]: A

## Q4. [Product owner] Should this part take in the new criteria from pull request #8 that concern publishing?

They are: a second run updates the existing pull request; output made with test stand-ins is never published; a test that only the publish job of the newsroom workflow can write; and a test that the new instructions ask only for English and Swedish.

A. Yes, these four; independent review (US-0209) and the article feed (US-0210) stay separate stories (Recommended)
B. No, keep to the approved requirements and take all of them later
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] What should happen to the party facts that the page renderer adds to every article?

Found while reading the renderer: it adds fixed facts from `data/political-glossary.json` to every page, outside the text that the newsroom's checks read. The first mention of each party gets its seats and role in brackets, some terms get an English explanation, and a box "How Swedish politics works" shows the government and the seats. The facts are from before the 2026 election (for example S 107 seats, and M, KD and L in government), and they are in English on the Swedish pages too.

A. Leave all of it out of articles dated 2026-12-15 or later; archived articles keep it, since it was right for their dates (Recommended)
B. Keep it, after updating the facts to the new parliament and writing them in Swedish as well; you confirm the facts before they are used
X. Other (please specify)

[Answer]: A

## Q6. [Product owner] Should the pull request contain the news index page?

FR7.1 asks for a pull request "with the news index updated". The site build makes `news/index.html` again at every deploy, from all articles. The file holds one time stamp and one long list line that change each time, so two open newsroom pull requests would always conflict in it: after you merge Monday's, Tuesday's cannot be merged until the conflict is solved.

A. No: the pull request holds only the articles and their pages, and the deploy updates the index (changes FR7.1) (Recommended)
B. Yes, as FR7.1 says; conflicts between open pull requests are solved by hand or by a new run
X. Other (please specify)

[Answer]: A
