# Unit Dependencies: Persona-led interface redesign (US-0403)

A unit depends on every unit whose code it needs in order to build or pass its tests.

```yaml
units:
  - name: u1-accounts
    kind: service
    depends_on: []
  - name: u2-design-foundation
    kind: ui
    depends_on: [u1-accounts]
  - name: u3-parliament-analytics
    kind: library
    depends_on: []
  - name: u4-public-pages
    kind: ui
    depends_on: [u2-design-foundation, u3-parliament-analytics]
  - name: u5-dashboards
    kind: ui
    depends_on: [u2-design-foundation, u3-parliament-analytics]
  - name: u6-billing
    kind: service
    depends_on: [u1-accounts, u2-design-foundation]
  - name: u7-email-and-alerts
    kind: service
    depends_on: [u1-accounts, u3-parliament-analytics, u6-billing]
  - name: u8-members-area
    kind: service
    depends_on: [u1-accounts, u2-design-foundation, u3-parliament-analytics, u6-billing, u7-email-and-alerts]
```

```mermaid
graph TD
  u2-design-foundation --> u1-accounts
  u4-public-pages --> u2-design-foundation
  u4-public-pages --> u3-parliament-analytics
  u5-dashboards --> u2-design-foundation
  u5-dashboards --> u3-parliament-analytics
  u6-billing --> u1-accounts
  u6-billing --> u2-design-foundation
  u7-email-and-alerts --> u1-accounts
  u7-email-and-alerts --> u3-parliament-analytics
  u7-email-and-alerts --> u6-billing
  u8-members-area --> u1-accounts
  u8-members-area --> u2-design-foundation
  u8-members-area --> u3-parliament-analytics
  u8-members-area --> u6-billing
  u8-members-area --> u7-email-and-alerts
```

Text fallback: an arrow means "depends on". The yaml block above is the source of truth.

## Integration points

| From | To | Integration |
|---|---|---|
| u2 | u1 | The frame calls the `session` function for the signed-in state; on failure it shows signed out |
| u4, u5 | u2 | Pages use the shared CSS tokens, the i18n resources and the frame renderer |
| u4, u5 | u3 | Import of analytics functions and the build-time search index |
| u6 | u1 | Checkout and webhook link a subscription to the account in the session |
| u6 | u2 | The Subscribe page uses the frame and tokens |
| u7 | u1, u6 | Saved searches belong to the signed-in account; only active subscriptions get alerts and briefings |
| u7 | u3 | The nightly matching reuses the search matcher |
| u8 | u1, u6 | The edge check verifies the session cookie and the active status |
| u8 | u3 | The nightly members files use the forecasts |
| u8 | u7 | The members pages manage saved searches and show briefings |
| u8 | u2 | The members pages use the frame |

Shared data: Supabase Postgres (accounts in u1, subscriptions in u6, saved searches in u7); the private store (members files written by u8 and u7). Each table has one owning unit, as in `components.md`.

## Parallel development

- With no edge between them, **u1** and **u3** can be built at the same time.
- After u1, u2 and u3: **u4**, **u5** and **u6** have no edges among them and can be built in parallel.
- u7 and u8 follow their dependencies.

## Sources

- `components.md` (depends_on), `decisions.md`, `unit-of-work.md`

## Assumptions & Open Questions

None.
