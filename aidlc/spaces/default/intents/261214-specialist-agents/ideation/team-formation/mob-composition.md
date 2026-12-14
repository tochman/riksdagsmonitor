# Mob Composition

## Construction execution

Parts that do not depend on each other are built in parallel by several Claude agents; dependent parts wait for their inputs (Q2).

| Wave | Parts built in parallel | Waits for |
|---|---|---|
| 1 | P1 Collect; P2 specialists and orchestrator against a fixture data bundle; P4 Translate against a fixture article | — |
| 2 | P3 Quality gate + assembly | P2 |
| 3 | P5 Publish | P3, P4 |
| 4 | P7 Election run | P2–P5 |
| 5 | P6 Schedule | Merge and 3 measured runs |

## Human checkpoints

The maintainer reviews the one first pull request (P1–P5, P7), runs the 3 measured runs, judges the articles, and reviews the schedule pull request (Q1, Q3).

## Assumptions & Open Questions

- Building P2 and P4 against fixtures in wave 1 assumes the data bundle and article formats are fixed in design first.
