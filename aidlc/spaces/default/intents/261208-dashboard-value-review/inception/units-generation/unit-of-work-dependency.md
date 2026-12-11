# Unit dependencies: subscriber value review of each dashboard (US-0106)

A unit depends on another when its code or its tests need that unit's code. One more rule applies: units that change the same older chart module get an edge, so the same file is never edited in two copies of the project at once. This file describes topology only. It sets no build order and no critical path.

```yaml
units:
  - name: u1-dashboard-framework
    kind: library
    depends_on: []
  - name: u2-profile-foundation
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u3-honest-data
    kind: ui
    depends_on: []
  - name: u4-attendance
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u5-close-votes
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u6-government-alignment
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u7-committee-workload
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u8-parties
    kind: ui
    depends_on: [u1-dashboard-framework, u3-honest-data]
  - name: u9-coalitions
    kind: ui
    depends_on: [u1-dashboard-framework, u3-honest-data]
  - name: u10-committees
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u11-ministers
    kind: ui
    depends_on: [u1-dashboard-framework, u2-profile-foundation]
  - name: u12-politician
    kind: ui
    depends_on: [u1-dashboard-framework, u2-profile-foundation, u4-attendance, u8-parties]
  - name: u13-election-cycle
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u14-pre-election
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u15-seasonal-patterns
    kind: ui
    depends_on: [u1-dashboard-framework]
  - name: u16-anomaly-detection
    kind: ui
    depends_on: [u1-dashboard-framework, u3-honest-data]
  - name: u17-risk
    kind: ui
    depends_on: [u1-dashboard-framework, u2-profile-foundation, u3-honest-data]
```

## Dependency diagram

```mermaid
graph LR
  U1["U1 framework"]
  U2["U2 profile foundation"] --> U1
  U3["U3 honest data"]
  U4["U4 attendance"] --> U1
  U5["U5 close votes"] --> U1
  U6["U6 government alignment"] --> U1
  U7["U7 committee workload"] --> U1
  U8["U8 parties"] --> U1
  U8 --> U3
  U9["U9 coalitions"] --> U1
  U9 --> U3
  U10["U10 committees"] --> U1
  U11["U11 ministers"] --> U1
  U11 --> U2
  U12["U12 politician"] --> U1
  U12 --> U2
  U12 --> U4
  U12 --> U8
  U13["U13 election cycle"] --> U1
  U14["U14 pre-election"] --> U1
  U15["U15 seasonal patterns"] --> U1
  U16["U16 anomaly detection"] --> U1
  U16 --> U3
  U17["U17 risk"] --> U1
  U17 --> U2
  U17 --> U3
```

Text fallback: U1 and U3 depend on nothing. U2 depends on U1. Every dashboard unit depends on U1. Ministers, Politician and Risk also depend on U2, because they link names to profiles through the profile index. Politician also depends on Attendance and Parties, because the member profile story adds profile links to their member lists (AC11.2.5). Parties, Coalitions, Anomaly detection and Risk also depend on U3, because U3 edits their older modules.

## Why each edge exists

| Edge | Reason |
|---|---|
| U2 → U1 | ProfileView renders through the framework's figures, Copy, citation and states; the profile index is written by the builder step U1 sets up |
| U4–U17 → U1 (shared files) | U1 splits the shared builder (`scripts/build-dashboard-summaries/build.ts`), the summary builders (`dashboard-views/summaries.ts`) and the view registry (`dashboard-views/index.ts`, `existing/common.ts`) into one module per dashboard, found by a file pattern, so later units add their own files and edit none of these shared ones |
| U4–U17 → U1 | Every dashboard uses the new view parts, the dates file and the size check |
| U11, U12, U17 → U2 | Their drill-downs link to profiles through the profile index (FR6.5, AC10.1.5, AC16.1.2); U11 and U12 also fill the profile figures |
| U12 → U4, U8 | US11.2 turns the plain-text member names on Attendance and Parties into profile links (AC11.2.5, AC3.1.5, AC7.1.4), so U12 edits their view files |
| U8, U9, U16, U17 → U3 | U3 edits `party-dashboard.ts`, `coalition-dashboard.ts`, `anomaly-detection.ts` and `risk-dashboard.ts`; these units move or delete charts in the same files |

## Integration points

| Between | Integration | Kind |
|---|---|---|
| U1 and every dashboard unit | The view contract (`DashboardView`, `ViewResult` with its new optional parts) | shared code (TypeScript types) |
| U1 and every dashboard unit | The dates file and the prepared-file format and size rule | shared data (build-time files) |
| U2 and U11, U12, U17 (and U4, U8 through U12) | The profile index and the profile URL pattern `profiles/members/<person id>`, `profiles/ministers/<person id>` | shared data |
| U2 and U11, U12 | The person figure file format, filled with that dashboard's figures | shared data |
| U1, U2 and the gate | The access list entries (dashboard slugs, profile kinds, "what you get") | shared code |
| All units | Interface text files in 14 languages | shared data (each unit adds its own keys) |

## Parallel development

Units with no path between them can be built in separate copies of the project. Each unit's code and tests must pass on their own, with the units they depend on and the project as it stands:

- U1 and U3 have no edge between them.
- After U1: U2, U4, U5, U6, U7, U10, U13, U14 and U15 have no edges among them.
- After U1 and U2: U11.
- After U1 and U3: U8, U9 and U16 have no edges among them. After U1, U2 and U3: U17.
- After U1, U2, U4 and U8: U12.

Two constraints apply to whatever order is chosen. The maintainer reviews dashboards one at a time (FR4.3), and the maintainer's standing preference is one builder at a time. So these sets show what the topology allows, not a plan to build in parallel.

## Sources

- components: `inception/domain-design/components.md` (file contracts, entity ownership).
- decisions: ADR-002, ADR-004, ADR-005, ADR-006, ADR-007 in `inception/domain-design/decisions.md`.
- requirements: FR4.3, FR5.1, FR6.5 in `inception/requirements-analysis/requirements.md`.
- stories: `inception/user-stories/stories.md` Dependencies section.
- [Q1] `units-generation-questions.md`.

## Assumptions & Open Questions

- [assumption] Interface text files are shared by every unit. Each unit adds keys under its own dashboard's prefix, so merges touch different lines; this is not a code dependency.
- [assumption] The free views link no names until US11.2, so none of them needs U2.
- [assumption] The requirement text updates (FR2.2, FR6.1, FR6.2, FR6.3) are documents, not code: they are a precondition stated in U1, not an edge.
