# Performance Requirements: U4 `u4-article-analysis`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules), `inception/requirements-analysis/requirements.md` (requirements: NFR1, NFR2) and `codekb/riksdagsmonitor/technology-stack.md` (technology-stack). Call limits, prices and the 55-minute deadline are U1's. The requirement numbers are this unit's own.

No questions were asked: the maintainer's answers Q1 to Q6 in Functional Design and U1's limits settle every target.

## Cost

| ID | Requirement | Measured by |
|---|---|---|
| NFR1.1 | Every Claude call goes through U1's `callClaude`. U4 imports no Claude client. | The existing lint rule; a test on the kinds used. |
| NFR1.2 | One article makes at most five specialist calls (six in an election run), one `writer` and one `writer-repair`, plus U3's two. No path adds another. | Tests that count calls on a fake gateway for every outcome. |
| NFR1.3 | An article starts only when its worst case fits: $2.36 with five specialists and $2.50 with six, as U1 reserves them at today's prices. | Tests with U1's real guard and a chosen amount spent. |
| NFR1.4 | No call is made for an article that cannot be published: none before the plan is made, and no Opus call when too few specialists answered (BR1.7). | Tests that count calls. |

How many articles fit in $4.00 depends on what the earlier ones cost. A new one starts only while at most $1.64 is spent. An article without repairs is estimated at about $0.85: five specialists $0.40 (20,000 tokens in and 4,000 out each), the writer $0.28 (20,000 in, 10,000 out), the translation $0.17 (12,000 in, 14,000 out). Two such articles cost $1.70, so a run would write two, and a third only when the first two average $0.82 or less. The rest are skipped for cost. The first measured runs replace the estimate.

## Duration

| ID | Requirement | Measured by |
|---|---|---|
| NFR2.1 | The job ends within U1's 55-minute deadline, whatever the calls do. When too little time is left, calls are refused, the current article is dropped and later ones are skipped with `time-limit`. | A test on a fake clock where every call takes 10 minutes. |
| NFR2.2 | An article without repairs is expected to take under 10 minutes: specialists at the same time, then the writer, then the translation. This is a target to compare with the first three measured runs, not a limit in the code. | Call times in the run log. |
| NFR2.3 | U4's own work for one article (reading, checking handoffs, assembling, the gate) takes under 5 seconds at the largest sizes allowed. | A test with six largest handoffs and an article of 36,000 characters. |
| NFR2.4 | No check grows explosively on hostile text: no regular expression with nested unbounded repeats, and a reply is never longer than the call kind's output limit. | A test with long runs of markers, brackets and digits. |
