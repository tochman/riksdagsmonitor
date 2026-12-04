# Domain Design — Questions

Inputs: `inception/requirements-analysis/requirements.md`, the code knowledge base (`architecture.md`, `component-inventory.md`, `business-overview.md`) and `inception/practices-discovery/team-practices.md`.

Already settled without a question:

- **OQ3, FR2.1** (confirmed in code): `update-cia-csv-data.yml` detects git changes (step `diff`, lines 401–413) and opens the pull request only when `has_changes == 'true'` (line 417). An unchanged export proposes nothing.
- **OQ3, FR5.3** (partly confirmed): `loadData` in `src/browser/shared/data-loader.ts` tries the same-origin URL, then the GitHub raw fallbacks, each with 3 retries, and throws when all fail. Every dashboard catches that error, but only 5 of the 12 dashboard files use the shared error-state helpers (`showErrorState`, `renderErrorFallback`). The other 7 handle it their own way. This is recorded in the model as a finding, not a gap.

### Q1. How fine-grained should the domain model be?
The code knowledge base lists 22 components. Several are build or governance tooling rather than domain logic.

A. About 10 domain components grouped into the three areas (data side, AI newsroom, public site), each mapped to the code-knowledge-base components it covers
B. One domain component per code-knowledge-base component (22)
C. Only the three areas, as three bounded contexts with their entities
X. Other (please specify)

[Answer]: A

### Q2. What happens to the tooling that is not domain logic? (CI and release pipelines, Copilot agents and skills, test suites, Vite build plugins, legacy and orphan scripts)

A. Leave it out of the component catalogue and list it in a "supporting, not modelled" table that maps each item to what it supports
B. Model each as a component like the rest
X. Other (please specify)

[Answer]: A

### Q3. Should this round's documentation deliverables (FR9–FR11) appear in the model?

A. Yes: model the documentation portfolio as one component that owns the Document, verdict and recommendation entities, so FR9–FR11 trace to it; the redesign draft (FR12) is recorded as deferred
B. No: keep the model strictly as-built and record FR9–FR12 as outside the model
X. Other (please specify)

[Answer]: B

### Q4. How should the final documentation-change step be added? (OQ1; you chose a final step, RA-Q2 = A)

A. Add Code Generation after Domain Design: its plan is the documentation recommendation, which you approve before anything changes, and it edits documents only
B. Leave the plan as it is and start the documentation changes as a separate piece of work
X. Other (please specify)

[Answer]: A
