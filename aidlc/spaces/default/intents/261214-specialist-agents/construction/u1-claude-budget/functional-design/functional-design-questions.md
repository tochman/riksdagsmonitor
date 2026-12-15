# Functional Design Questions: U1 `u1-claude-budget`

U1 is the Claude and budget foundation: ClaudeGateway, BudgetGuard and the run log. These questions settle the review findings carried into this unit: the budget reservation (Domain Design R-01), the `max_tokens` limits and the worked worst case of one article (Domain Design R-02), and how one run log crosses the three jobs (Units Generation R-01, R-02).

Prices used below (list prices, 2026-12-14): Claude Opus 5.5 $4 input, $20 output, $5 cache write (5 min), $0.20 cache read per million tokens; Claude Sonnet 5.5 $2 input, $10 output, $2.50 cache write, $0.10 cache read. Thinking tokens count as output and fall within `max_tokens`. The worst case prices every input token at the cache-write price and every call at its full `max_tokens`.

## Q1. [Architect] Which `max_tokens` limits, and so which worst case per article?

The budget starts an article only if its worst case still fits in what is left of the $4 (ADR-002). The limits decide how many articles a run is sure to get. An article is 5 specialists, Opus, one Opus repair, the translation and one translation repair. Inputs are capped too: each specialist reads at most 30,000 tokens of bundle.

A. Specialist 6,000, Opus 16,000, translation 20,000: worst case $2.36 per article ($2.50 with the election specialist). One article is always sure; a second starts only if the first cost $1.64 or less, which is the usual case.
B. Specialist 4,000, Opus 12,000, translation 16,000: worst case $1.99 per article ($2.11 election). Two articles are always sure; less room for long analyses.
C. Specialist 8,000, Opus 24,000, translation 28,000: worst case $3.10 per article. Only one article is sure, and the most room for long answers.
X. Other (please specify)

[Answer]: A

## Q2. [Architect] How is a call's input counted before it is admitted?

The reservation needs the call's input size before it is sent.

A. Count it with the free token-counting endpoint (`messages.countTokens`) before each call: exact, one extra request per call
B. Estimate it from the text length (characters divided by 3, rounded up): no extra request, a little over-cautious
X. Other (please specify)

[Answer]: A

## Q3. [Developer] Where do the prices live?

A. In a small JSON price file in the repository, read at start and checked by a test that every model the pipeline uses has a price; the maintainer updates it by hand when prices change
B. As constants in the code
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How does one run log cross the three jobs?

Units Generation review R-01 and R-02: collect, analyse and publish are separate jobs that hand over only through workflow artifacts, and a stop in collect must keep analyse from making any AI call.

A. One `run-log.json` travels in the run's workflow artifact; each job reads it, checks its format version, adds its part and writes it back. U1 owns reading, extending and writing it. A `stopReason` field written by collect tells the workflow to skip analyse.
B. Each job writes its own log file, and publish merges them at the end
X. Other (please specify)

[Answer]: A
