## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-dashboard-value-review/inception/units-generation/unit-of-work-dependency.md > yaml block, u12-politician depends_on | Story AC11.2.5 makes U12 (member profile) add profile links to the member lists on Attendance (U4) and Parties (U8). That edits U4's and U8's view files, yet U12 lists neither U4 nor U8 as a dependency. Built in a separate copy, U12 has no Attendance or Parties views to edit and the edit collides with those units. The unit's own rule says units editing the same file get an edge. | Add U4 and U8 to U12's depends_on, or move the link-adding work out of U12 into a named unit that depends on all three. Update the diagram, edge table and parallel sets (U4, U11, U12 are no longer free of edges). | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-dashboard-value-review/inception/units-generation/unit-of-work.md > U4-U7 and U8-U17 text; unit-of-work-dependency.md > "Why each edge exists" | Stories keep member names plain text in Attendance and Parties until US11.2 (AC3.1.5, AC7.1.4, stories.md line 287). unit-of-work.md says U4 links names to profiles through the profile index and the dependency file gives U4 and U8 an edge to U2 for that reason. The two statements contradict each other. It is unclear what U4 and U8 must pass on their own, or whether U4 and U8 or U12 own the links. | Decide one owner for the member-name links. Either U4 and U8 link (then fix the stories) or U12 links (then drop the U4 and U8 edges to U2 that exist only for links, and add the U12 edges from the first finding). Make unit-of-work.md and the dependency file say the same. | New |
| R-03 | Major | aidlc/spaces/default/intents/261208-dashboard-value-review/inception/units-generation/unit-of-work-dependency.md > Parallel development and yaml block | Shared files with no edge. `scripts/build-dashboard-summaries/build.ts` (a single 134-line file today), `src/browser/dashboard-views/summaries.ts` (277 lines, one file for several dashboards' summaries), `dashboard-views/index.ts` (registry) and `dashboard-views/existing/common.ts` are edited by many dashboard units. Only the older chart modules get the same-file edge rule, so the claim that U5-U7, U10, U13-U15 (and others) can run in separate copies is unsupported. Components.md says one module per dashboard, but nothing assigns the split of build.ts or summaries.ts to a unit. | Assign the split of build.ts and summaries.ts into per-dashboard modules, and a registry change, explicitly to U1 (state it in its owns list). If that is not done, add edges between units editing the same file. State in the dependency file which shared files remain and how conflicts are avoided. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-dashboard-value-review/inception/units-generation/unit-of-work.md > Assumptions & Open Questions | The open item says requirement text updates (FR2.2, FR6.1-6.3) belong in U1's first change. U2 and U3 consume those rules (the profile access rules, the failed state) but U3 has no dependency on U1, so it can start without the corrected text. | Say which units rely on the corrected requirement text, or make the update a stated precondition for the units that read it. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-dashboard-value-review/inception/units-generation/unit-of-work.md > U11 and U12 | U2 owns the "free figure slot" and the profile figure files, while U11 and U12 fill the figures. U11 and U12 are sized XL and each carries two stories (a dashboard review and a profile). Stories.md itself calls them candidates for splitting. | Confirm the XL sizing is intended, or split each into a dashboard unit and a profile unit. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Manual cycle check of the yaml edge block | Acyclic (U1 and U3 roots; every other edge points to U1, U2 or U3) | No cycle. Edges are valid names. |
| Story coverage (story map vs stories.md, 23 stories) | All assigned | Coverage is complete. |
| Code spot-check (src/browser/dashboards, dashboard-views, build-dashboard-summaries) | Math.random or mock in coalition, party, risk, anomaly modules (matches U3); build.ts, summaries.ts and registry are shared single files | Confirms U3's edges. Confirms the shared-file finding. |

### Summary

The graph has no cycles and every story is covered, but U12's missing edges to U4 and U8, the U2 link-ownership contradiction, and unassigned shared files (build.ts, summaries.ts, the view registry) mean the independence and separate-copy claims do not hold yet.
