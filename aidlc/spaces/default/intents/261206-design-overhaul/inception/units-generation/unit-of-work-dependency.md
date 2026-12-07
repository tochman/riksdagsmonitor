# Unit Dependencies: US-0405 design overhaul

The dependency graph between the units in `unit-of-work.md`, from the component dependencies in `components.md` (components) and the decisions in `decisions.md` (decisions). It describes what depends on what, not the order to build in. Independent units may be built at the same time [Q2].

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q2] `units-generation-questions.md` in this folder.

## Edges

```yaml
units:
  - name: u1-foundation
    kind: ui
    depends_on: []
  - name: u2-site-frame
    kind: ui
    depends_on: [u1-foundation]
  - name: u3-homepage
    kind: ui
    depends_on: [u1-foundation, u2-site-frame]
  - name: u4-news
    kind: ui
    depends_on: [u1-foundation, u2-site-frame]
  - name: u6-subscriber-gate
    kind: ui
    depends_on: [u1-foundation, u2-site-frame]
  - name: u5-dashboards
    kind: ui
    depends_on: [u1-foundation, u2-site-frame, u6-subscriber-gate]
  - name: u7-member-pages
    kind: ui
    depends_on: [u1-foundation, u2-site-frame]
  - name: u8-static-pages
    kind: ui
    depends_on: [u1-foundation, u2-site-frame]
  - name: u9-conformance
    kind: packaging
    depends_on: [u1-foundation, u2-site-frame, u3-homepage, u4-news, u5-dashboards, u6-subscriber-gate, u7-member-pages, u8-static-pages]
```

```mermaid
graph TD
  U2[u2-site-frame] --> U1[u1-foundation]
  U3[u3-homepage] --> U2
  U4[u4-news] --> U2
  U6[u6-subscriber-gate] --> U2
  U5[u5-dashboards] --> U6
  U5 --> U2
  U7[u7-member-pages] --> U2
  U8[u8-static-pages] --> U2
  U9[u9-conformance] --> U3
  U9 --> U4
  U9 --> U5
  U9 --> U7
  U9 --> U8
```

Text version: U2 depends on U1. U3, U4, U6, U7 and U8 each depend on U1 and U2. U5 depends on U1, U2 and U6. U9 depends on every other unit. Arrows point from a unit to what it needs.

## Why U5 depends on U6

The approved plan put the gate after the dashboards. Building it showed the opposite edge is the real one: the hub's access column (U5) reads `DashboardAccessPolicy`, which U6 owns. U5 also owns the hook-up: `scripts/build-dashboard-pages.py` adds the gate's script tag and mount point to the 10 subscriber pages, using U6's module. U6 builds and tests its gate against a fixture page and needs nothing from U5. So U5 depends on U6. This reverses the wording of Q3 answer A ("the gate depends on the dashboard pages"); the edge follows `components.md`, where PageRenderers depends on DashboardAccessPolicy and DashboardGate does not depend on PageRenderers. The units, their contents and the parallelism stay as approved.

## Integration points

| From | To | Through |
|---|---|---|
| U2 | U1 | foundation classes and tokens; the theme script file U2 adds to every page |
| U3, U4, U7, U8 | U2 | the shared frame from `scripts/render-lib/chrome`, and frame texts |
| U5 | U6 | `DashboardAccessPolicy` for the hub's access column; the gate module U5 wires into the 10 subscriber pages |
| U6 | existing billing client | `fetchStatus` and `GET /api/subscription-status`, unchanged |
| U9 | all | rendered pages in `dist/` and their computed styles |

## Parallel development

- After U1 and U2: U3, U4, U6, U7 and U8 have no edges between them and can be built at the same time.
- U5 has no edge to U3, U4, U7 or U8, so it can be built alongside them; its only extra dependency is U6.
- U9 needs all the others.

Each unit's code and tests must pass with its own code, the units it depends on, and the project as it stands.

## Assumptions & Open Questions

None.
