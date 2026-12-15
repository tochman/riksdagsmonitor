# Scope Definition: questions

Context: the approved intent covers US-0206 (split pipeline: collect, analyse, translate, publish), US-0207 (specialists + orchestrator), US-0208 (one 2026 election analysis) and the Swedish translation (US-0508), with nothing left out; built after the Netlify move; at most $4 a run and $100 a month.

Proto-units used below:
- **P1 Collect**: the collect step writes one dated data bundle, no AI (US-0206)
- **P2 Specialists + orchestrator**: five Sonnet 5.5 specialists in parallel, handoffs in one schema, Opus 5.5 writes the English article, cost per agent recorded (US-0207)
- **P3 Quality gate + assembly**: stubs, executive brief structure, `validate-article`, English-only text; only files in the aggregation order publish (US-0207)
- **P4 Translate**: whole article to Swedish with Sonnet 5.5 (US-0508)
- **P5 Publish**: one pull request per run with English and Swedish and a cost summary (US-0206)
- **P6 Schedule + old workflows**: weekday schedule after 3 measured runs; old gh-aw news schedules switched off (US-0206)
- **P7 Election run**: the one hand-started 2026 election analysis with an election specialist (US-0208)

## Q1. What is the smallest slice that delivers value first?

A. P1 + P2 + P3: a hand-started run produces an English article that passes the gate, with its cost recorded, written to the run's artifacts (no PR yet)
B. P1 to P5: a hand-started run opens a pull request with English and Swedish
C. Everything except the schedule (P1–P5 and P7) before anything is merged
X. Other (please specify)

[Answer]: C

## Q2. Which order should the units follow?

A. Dependency-first: P1, P2, P3, P4, P5, then the 3 measured runs, P6, and P7 last
B. As A, but P7 (the election run) right after P5, before the schedule, since the archive gap since June 2026 is largest there
C. Risk-first: P2 first on a hand-made bundle, to measure cost before building collect
X. Other (please specify)

[Answer]: A

## Q3. Which of these are must-have, and which can slip to a later story if time or cost says so?

A. All seven are must-have (Q8 of the intent: nothing is left out)
B. P1–P6 must-have; P7 the election run should-have
C. P1–P5 must-have; P6 schedule and P7 election should-have
X. Other (please specify)

[Answer]: A

## Q4. When should the old gh-aw news schedules be switched off?

The feasibility answer keeps the old workflows with schedules off. They fail on every scheduled run today.

A. In the first unit, so the failing runs stop now
B. In P6, together with the new schedule
X. Other (please specify)

[Answer]: A

## Q5. How do Q1, Q2 and Q4 fit together? (follow-up)

Q1 says P1–P5 and P7 come before anything is merged; Q2 puts the schedule (P6) before the election run (P7); Q4 switches the old schedules off in the first unit, which needs either a merge or a setting on GitHub.

A. Build order P1, P2, P3, P4, P5, P7, then P6. One pull request for P1–P5 and P7. The old news schedules are switched off now on GitHub (`gh workflow disable`, files unchanged), and P6 later removes their `schedule:` triggers in the files
B. As A, but one pull request per part, each merged when its part is done; P1's pull request also removes the old `schedule:` triggers
C. Build order as Q2 (P6 before P7), one pull request at the end for everything, old schedules removed in that pull request
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1 + Q5: the first deliverable is everything except the schedule: P1 collect, P2 specialists and orchestrator, P3 quality gate and assembly, P4 Swedish translation, P5 publish, and P7 the election run, in one pull request.
- Q2 + Q5: build order P1, P2, P3, P4, P5, P7, then the 3 measured runs and P6 the weekday schedule.
- Q3: all seven parts are must-have.
- Q4 + Q5: the 13 scheduled old gh-aw news workflows were switched off on GitHub on 2026-12-14 (`gh workflow disable`, files unchanged; done); P6 later removes their `schedule:` triggers in the files. The two not on a schedule (Election Cycle, Host-side PAT PR fallback) stay active.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
