# Requirements Analysis: Questions

Story US-0210 already settles most of the behaviour: one JSON file per article, an index, versions, corrections and withdrawals, and signed notifications without content. These questions cover what it leaves open.

## Q1. [Product owner] Older articles

Which articles should other publications, such as Torgny, get as full text? Only the two articles of 15 December have been through the new checks. The 519 older ones are long raw analyses, and about 300 of them have no source text in the repository.

A. Full text for the new articles; title, summary, documents and page link for the older ones (recommended)
B. Full text for every article that has a source text
C. Only the new articles; the older ones are not in the feed at all
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] The specialists' findings

The story puts the specialists' findings, evidence, confidence and open questions in the feed. Nobody reviews them separately: only the finished article is reviewed, and a finding can contain an error that was corrected in the article. How should they be published?

A. Publish them, clearly marked as working notes that were not reviewed, where the article goes first if the two differ (recommended)
B. Publish only the cited documents with links and excerpts, not the specialists' own statements
C. Publish no evidence yet
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Evidence for today's two articles

The interpellations and committee report articles of 15 December were corrected by hand after the run. The run's findings still exist. Two statements in them are known to be wrong against the sources: which government closed Renmarkskommittén, and what the municipal leaders did about the Sund–Jaren ferry. What should the feed hold for these two?

A. The findings, with those two statements corrected and the correction noted in the file (recommended)
B. No evidence for these two, marked as not available
X. Other (please specify)

[Answer]: A

## Q4. [Product owner] Notifications

Torgny has nothing yet that can receive a notification: its story for that (US-0710) is planned. Torgny can read the feed without notifications. When should they be built?

A. Build and test them now, switched off until you add a subscriber (recommended, since the story asks for them)
B. Deliver only the feed now, and the notifications in a later piece of work
X. Other (please specify)

[Answer]: A

## Q5. [Operations] The missing security headers

The live site does not send the security headers that `netlify.toml` defines, such as the one that stops other sites from framing it. The deploy does not seem to use that file. Should this be fixed here?

A. Yes, fix it in this piece of work and check the headers after the deploy (recommended)
B. No, handle it as a separate fix
X. Other (please specify)

[Answer]: A
