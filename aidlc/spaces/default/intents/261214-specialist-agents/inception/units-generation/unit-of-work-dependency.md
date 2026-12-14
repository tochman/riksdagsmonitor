# Unit Dependencies: restart the newsroom with specialist agents

Upstream: `inception/domain-design/components.md` (components, the `depends_on` edges), `inception/domain-design/decisions.md` (decisions), and `inception/requirements-analysis/requirements.md` (requirements). This file describes which unit needs which; the build order is chosen in Delivery Planning.

## Dependency Graph

```yaml
units:
  - name: u1-claude-budget
    kind: library
    depends_on: []
  - name: u2-bundle-collector
    kind: service
    depends_on: [u1-claude-budget]
  - name: u3-swedish-translation
    kind: library
    depends_on: [u1-claude-budget]
  - name: u4-article-analysis
    kind: service
    depends_on: [u1-claude-budget, u2-bundle-collector, u3-swedish-translation]
  - name: u5-publish-workflow
    kind: service
    depends_on: [u1-claude-budget, u4-article-analysis]
```

```mermaid
flowchart BT
  U1["U1 u1-claude-budget"]
  U2["U2 u2-bundle-collector"]
  U3["U3 u3-swedish-translation"]
  U4["U4 u4-article-analysis"]
  U5["U5 u5-publish-workflow"]
  U2 -->|"RunLog"| U1
  U3 -->|"ClaudeGateway"| U1
  U4 -->|"ClaudeGateway, BudgetGuard, RunLog"| U1
  U4 -->|"bundle format"| U2
  U4 -->|"translator"| U3
  U5 -->|"run log format"| U1
  U5 -->|"outcomes, article files"| U4
```

<!-- Text fallback: U2 and U3 depend on U1. U4 depends on U1, U2 and U3. U5 depends on U1 and U4. U1 depends on nothing. -->

## Why each edge exists

| Unit | Depends on | Why its code or tests need it |
|---|---|---|
| U2 | U1 | BundleCollector records its window, counts and stops through RunLog |
| U3 | U1 | ArticleTranslator calls Claude only through ClaudeGateway |
| U4 | U1 | Specialists and the writer call Claude through ClaudeGateway; the coordinator asks BudgetGuard whether an article fits and records outcomes in RunLog |
| U4 | U2 | RunCoordinator and the specialists read the bundle and document-set format U2 writes |
| U4 | U3 | RunCoordinator runs the translation as the last step of each article (ADR-002) |
| U5 | U1 | ArticlePublisher reads the run log format for the pull request summary |
| U5 | U4 | ArticlePublisher reads the article outcomes and article files U4 writes |

## Integration Points

| Between | Mechanism | Contract |
|---|---|---|
| U2, U3, U4, U5 and U1 | In-process TypeScript calls | ClaudeGateway, BudgetGuard and RunLog interfaces |
| U2 to U4 | Files in the run folder, passed as a workflow artifact between the `collect` and `analyse` jobs | Bundle and document-set format (versioned) |
| U4 to U3 | In-process call | Translate one article; result with the validator's mismatches |
| U4 to U5 | Files in the run folder, passed as a workflow artifact between the `analyse` and `publish` jobs | Article files, `article.sv.md`, handoffs, and the outcomes block of `run-log.json` |
| U5 and existing code | In-process and CLI calls | Aggregator (order list only), renderer (`article.sv.md`), news index generator |

## Parallel Development

Units with no edge between them can be built at the same time, each in its own copy of the project (Q4):

- **U2 and U3**: both depend only on U1. Each builds and tests with U1 and the project as it stands.
- U4 needs U1, U2 and U3; U5 needs U1 and U4. So the valid orderings differ only in whether U2 or U3 comes first, or both together.

Each unit's tests pass with its own code, the units it depends on, and the project as it is: U4's tests fake the Claude API through U1 and use small bundle fixtures in U2's format; U5's tests use run-folder fixtures in U4's format.
