# Requirement-to-Unit Map: restart the newsroom with specialist agents

Upstream: `inception/requirements-analysis/requirements.md` (requirements; no `stories.md` was produced, so rows are keyed by functional requirement), `inception/domain-design/components.md` (components) and `inception/domain-design/decisions.md` (decisions). Each Unit named on a row traces that requirement's acceptance criteria in its Functional Design.

## Map

| Requirement | Unit ID | Directory |
|---|---|---|
| FR1.1 | U2 | u2-bundle-collector |
| FR1.2 | U2 | u2-bundle-collector |
| FR1.3 | U2 | u2-bundle-collector |
| FR1.4 | U2 | u2-bundle-collector |
| FR1.5 | U2 | u2-bundle-collector |
| FR1.6 | U2 | u2-bundle-collector |
| FR1.7 | U2 | u2-bundle-collector |
| FR2.1 | U4 | u4-article-analysis |
| FR2.2 | U4 | u4-article-analysis |
| FR2.3 | U4 | u4-article-analysis |
| FR2.4 | U4 | u4-article-analysis |
| FR2.5 | U4 | u4-article-analysis |
| FR3.1 | U4 | u4-article-analysis |
| FR3.2 | U4 | u4-article-analysis |
| FR3.3 | U4 | u4-article-analysis |
| FR4.1 | U1 | u1-claude-budget |
| FR4.2 | U1 | u1-claude-budget |
| FR4.3 | U4 | u4-article-analysis |
| FR4.4 | U1 | u1-claude-budget |
| FR4.5 | U1 | u1-claude-budget |
| FR4.6 | U1; U4 | u1-claude-budget; u4-article-analysis |
| FR5.1 | U4 | u4-article-analysis |
| FR5.2 | U4 | u4-article-analysis |
| FR5.3 | U5 | u5-publish-workflow |
| FR6.1 | U3 | u3-swedish-translation |
| FR6.2 | U5 | u5-publish-workflow |
| FR6.3 | U3 | u3-swedish-translation |
| FR6.4 | U3 | u3-swedish-translation |
| FR6.5 | U3; U4 | u3-swedish-translation; u4-article-analysis |
| FR7.1 | U5 | u5-publish-workflow |
| FR7.2 | U5 | u5-publish-workflow |
| FR7.3 | U5 | u5-publish-workflow |
| FR7.4 | U5 | u5-publish-workflow |
| FR7.5 | U5 | u5-publish-workflow |
| FR8.1 | U5; U2 | u5-publish-workflow; u2-bundle-collector |
| FR8.2 | U5 | u5-publish-workflow |
| FR8.3 | U5 | u5-publish-workflow |
| FR8.4 | U5 | u5-publish-workflow |
| FR8.5 | U5 | u5-publish-workflow |
| FR9.1 | U4 | u4-article-analysis |
| FR9.2 | U2 | u2-bundle-collector |
| FR9.3 | U4 | u4-article-analysis |
| FR9.4 | U4 | u4-article-analysis |
| FR10.1 | U1 | u1-claude-budget |
| FR10.2 | U1; U5 | u1-claude-budget; u5-publish-workflow |
| FR10.3 | U5 | u5-publish-workflow |

## Requirements spanning several units

| Requirement | How the units share it |
|---|---|
| FR4.6 | U1 maps the API's spend-limit refusal to "monthly limit reached" and refuses further calls; U4 keeps the finished articles and stops |
| FR6.5 | U3 makes the one repair attempt and reports failure; U4 drops the article and records why |
| FR8.1 | U5's workflow takes the hand-start date and election options; U2's `collect` entry point applies them |
| FR10.2 | U1 reads the key only from the environment and never logs it; U5's workflow takes it from the `newsroom` environment only in the `analyse` job |

## Order of work within each unit

Each unit is built test-first (team practice): a failing Vitest test, then the code, then refactoring, in one pull request.

- **U1**: BudgetGuard (prices, reservation, records) → ClaudeGateway (fake SDK client) → RunLog.
- **U2**: run window and options → MCP wake-up and stop → document sets per type → context sources → election context → no-new-documents stop.
- **U3**: ArticleTranslationValidator → ArticleTranslator with its repair → the file-ownership rule.
- **U4**: role definitions and guides with the handoff schema → SpecialistRunner → ArticleGate → ArticleWriter with its repair → RunCoordinator (order, fits, end to end, drops, election, monthly stop) → `analyse` entry point.
- **U5**: aggregator order-list change → renderer `article.sv.md` → ArticlePublisher and its summary → workflow contract test then the workflow file → the old schedules removed.

## Coverage Check

- All 46 functional sub-requirements (FR1.1 to FR10.3) have at least one unit.
- Every unit has rows: U1 (7), U2 (9), U3 (4), U4 (16), U5 (14). Rows naming two units count once for each.
