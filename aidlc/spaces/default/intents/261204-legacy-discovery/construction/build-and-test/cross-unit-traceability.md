# Cross-Unit Traceability

Source: `aidlc engine sensor-traceability --stage build-and-test`, run 2026-12-04. Zero-Unit scope: everything traces to the stage-level Code Generation.

## Verdict

**Fail (finding):** 3 requirements are uncovered: FR12.1, FR12.2, FR12.3. The other 48 of 51 requirement IDs are covered (built or `N/A` with a reason).

FR12 is the redesign draft. Its heading says it "may wait for a later round", and Code Generation's `traceability.json` marks all three `Deferred` (ADR-003). It is a planned deferral, not a missed build, but it is still uncovered by this work.

## Built

| ID | Owning stage | Target |
|---|---|---|
| FR9.1, FR9.2, FR9.3, FR9.4 | code-generation | `construction/code-generation/code-generation-plan.md` (inventory and recommendation) |
| FR9.5 | code-generation | `construction/code-generation/unit-test-instructions.md` (check 5) |
| FR9.6 | code-generation | `ARCHITECTURE.md` |
| FR10.1, FR10.2 | code-generation | `construction/code-generation/code-summary.md` |
| FR10.3 | code-generation | `construction/code-generation/unit-test-instructions.md` (check 6) |
| FR10.4 | code-generation | `construction/code-generation/code-generation-plan.md` |
| FR11.1 | code-generation | `README.md` |
| FR11.2 | code-generation | `ARCHITECTURE.md` |
| FR11.3 | code-generation | `construction/code-generation/unit-test-instructions.md` |
| NFR9, NFR10 | code-generation | `construction/code-generation/code-generation-plan.md` |
| NFR11 | code-generation | `README.md` |

## Not applicable to this step (with reason)

| IDs | Reason |
|---|---|
| FR1.1-FR7.1 (20 IDs) | As-built behaviour, modelled in Domain Design; this documentation-only step changes no code (C1). FR4.3's text was corrected from 14 to 13 article types (plan Step 11). |
| FR8.1, FR8.2, FR8.3 | Realised by the Domain Design model (`components.md`), not by this step |
| NFR1 | No code or test changed; the floor was still checked here and is met (`test-results.md`) |
| NFR2-NFR8 | No workflow, deploy configuration, newsroom code, page, TypeScript, data handling or hosting changed (C1) |
| NFR12 | Language coverage applies to the site analysis in earlier stages; this step changes no page |

## Uncovered

| ID | Requirement | Status upstream |
|---|---|---|
| FR12.1 | Redesign draft names the new purpose, three audiences and analysis levels | Deferred (later round) |
| FR12.2 | Draft reflects the confirmed direction (SV/EN only, neutral tone, fewer deeper articles, open source) | Deferred (later round) |
| FR12.3 | Levels of analysis and pricing left open | Deferred (later round) |
