# Market Trends and Rules

## Rules that apply to an AI-written newsroom

- **EU AI Act, transparency:** AI-generated text published to inform the public on matters of public interest must be disclosed as AI-generated, unless a human reviews it and takes editorial responsibility. Here the maintainer reviews every article pull request before it publishes, and that review is the human editorial control (Q5; intent statement, Decision-Makers: the maintainer reviews every article pull request).
- **Swedish press ethics:** accuracy and the right of reply are followed as a voluntary standard (Q5). Accuracy maps onto the specialists' evidence with document references and links (US-0207 handoff schema).

## AI model pricing trend

Current Claude API prices per million tokens (Q3, Q4 context):

| Model | Role here | Input | Output | Cache read |
|---|---|---|---|---|
| Claude Opus 5.5 | Orchestrator that writes the article | $4 | $20 | $0.20 |
| Claude Sonnet 5.5 | Specialists and Swedish translation | $2 | $10 | $0.10 |

The Message Batches API runs requests asynchronously at 50% of these prices (Q4). Prices are falling between model generations (Opus 5.5 costs less than Opus 5 at $5 / $25), which helps the cost target of about $1–4 per run (intent statement, Success Metrics).

## Audience

No audience target is defined yet (Q6).

## Assumptions & Open Questions

- The EU AI Act reading above is the maintainer's working position, not legal advice; whether a disclosure line is still wanted on articles is open (Q5, Q2).
- Prices are list prices at the time of writing and can change; the first hand-started runs measure the real cost (intent statement, Success Metrics).
