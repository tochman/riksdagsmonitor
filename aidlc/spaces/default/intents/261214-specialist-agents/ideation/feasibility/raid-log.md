# RAID Log

## Risks

| ID | Risk | Likelihood | Impact | Mitigation | Source |
|---|---|---|---|---|---|
| R-1 | A run costs more than $4 | Medium | High | 3 measured hand-started runs before the schedule; record tokens and cost per agent; prompt caching and Batches | Q2, build-vs-buy |
| R-2 | The month reaches $100 and later runs fail until the next month | Low | Medium | 22 weekday runs at $4 stay near $88; the run log shows spend per run | Q7 |
| R-3 | The Render MCP server is down or changes, so the collect step gets no Riksdag data | Medium | High | Fail the run early with a clear log line; no article rather than a thin one | Q3 |
| R-4 | Article quality falls below the archive | Medium | High | Maintainer compares each early article with an archived one before turning on the schedule | intent statement Q4 |
| R-5 | A leaked API key spends against the account | Low | High | Key only in the `newsroom` environment; Console spend limit caps the damage at $100 a month | Q1, Q7 |
| R-6 | The Batches API delays a daily article by hours | Medium | Low | A daily article can wait; hand-started runs may run synchronously | build-vs-buy |

## Assumptions

| ID | Assumption | Source |
|---|---|---|
| A-1 | The existing fetch scripts produce enough data for the specialists without new sources | intent statement Q8; Q3 |
| A-2 | EU processing is available or not needed; requests otherwise use the API default | Q5 |
| A-3 | The maintainer reviews each article pull request within a day | intent statement Q6 |

## Issues

| ID | Issue | Source |
|---|---|---|
| I-1 | The old gh-aw news workflows run on schedule and fail ("model not supported" on Copilot); their schedules are to be switched off in this work | Q4; market-research diary |
| I-2 | The Riksdag MCP server was reached by the gh-aw agents through MCP configuration, not by the fetch scripts; the collect step needs its own client for it | Q3 |
| I-3 | The article prompts still demand HTML in 14 languages and must be replaced | US-0206 notes |

## Dependencies

| ID | Dependency | Source |
|---|---|---|
| D-1 | US-0906 Netlify hosting finished, so merged articles deploy | Q6 |
| D-2 | The maintainer's Anthropic account with a Console spend limit and an API key | Q1, Q7 |
| D-3 | The Render MCP server and the official data sources | Q3 |
| D-4 | US-0508 Swedish translation of the whole article | intent statement Q4 |

## Assumptions & Open Questions

- A-2 is open until design checks the API's processing regions.
