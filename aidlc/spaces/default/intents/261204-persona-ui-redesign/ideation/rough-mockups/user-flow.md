# User flow: Persona-led interface redesign (US-0403)

The core flows the redesigned site must support, one per audience plus the subscription. Same in both visual directions; see `wireframes.md` and the design canvas https://claude.ai/artifact/SFUUaXyq8AqJjW9jrTFynC. Based on `intent-statement.md` (three equal audiences, three-click goal), `scope-document.md` and `intent-backlog.md` (items 2–5 and 8).

## Core flow

```mermaid
flowchart TD
    H[Homepage] --> W[This week's decisions]
    H --> S[Search the record]
    H --> L[Learn]
    H --> N[News list]
    W --> A[Article: what happened, who voted how]
    N --> A
    S --> V[Vote or member page]
    S --> D[Dashboard]
    D --> CSV[Download CSV]
    L --> LS[Lesson with discussion questions]
    LS --> D
    A --> D
    H --> SUB[Subscribe]
    A --> SUB
    D --> SUB
    SUB --> ACC[Create account and pay with provider]
    ACC --> M[Members' area]
    LANG[Language picker, every page] -.-> N
    N --> E{Articles in this language?}
    E -- yes --> A
    E -- no --> EMPTY[Empty state: read in English or Swedish]
```

Text version:

1. **Citizen or voter:** Homepage, then "This week's decisions", then an article explaining what happened and who voted how. Two clicks.
2. **Journalist or researcher:** Homepage, then search, then a vote, member or dashboard page, then download the CSV. Three clicks to the data.
3. **Teacher or student:** Homepage, then Learn, then a lesson with discussion questions, which links on to a dashboard. Two clicks to the lesson.
4. **Any visitor who wants more:** Subscribe from the homepage, an article or a dashboard, create an account and pay through the provider, then open the members' area.
5. **Language:** the picker on every page changes the interface language. The news list then shows articles in that language. For languages other than English and Swedish it shows an empty state with links to both.

## Checks against the goals

| Goal (from `intent-statement.md`) | How the flow meets it |
|---|---|
| Each audience reaches its content in three clicks or fewer | Flows 1–3 take two or three clicks |
| Less clutter | Homepage has four sections instead of today's many; each one leads somewhere |
| 14 languages, right to left | Language picker in the header of every page; flow 5 |
| Subscription in this release | Flow 4, reachable from the three main page types |

## Sources

- Initial description: persona-led UI redesign, US-0403 [desc]
- `intent-statement.md`: problem, audiences and success measures
- `scope-document.md` and `intent-backlog.md`: pages in scope, subscription, one release
- `rough-mockups-questions.md` [Q4]
- `approval-handoff-questions.md`: Direction A chosen, Learn kept as a scope change

## Assumptions & Open Questions

- [assumption] Account creation and payment happen on an outside provider's pages, as the scope document assumes; the flow shows them as one step.
- Personas written in the User Stories step may add or reorder steps in these flows.
