# Cross-Unit Traceability: 261204-persona-ui-redesign

**Verdict: fail on the traceability record (8 IDs), with no gap in what was built or tested.**

`aidlc engine sensor-traceability --stage build-and-test` (run 2, 2026-12-06) traced 41 functional requirements, 11 non-functional requirements and every acceptance criterion against the eight units' `traceability.json` files.
- **Covered:** every ID except the 8 listed below. That includes FR1.1–FR9.4 apart from FR8.2, NFR1–NFR5, NFR8, and every acceptance criterion apart from AC8.2.2 and AC8.10.2.
- **Not covered:** 8 IDs, listed below. Each is surfaced at the approval gate as a finding.

## Uncovered IDs

| ID | Why the sensor reports it | Where it is actually handled | Owning stage or Unit | Target file | Finding |
|---|---|---|---|---|---|
| AC8.2.2 | No unit's `traceability.json` names a file for it | The tax amount per country is calculated by Stripe Tax. U6 sends `automatic_tax` and checks it in `tests/supabase/billing/handlers.test.ts`, but the amounts per country can only be checked in Stripe test mode | u6-billing; the maintainer's Stripe test-mode check | `supabase/functions/_shared/billing/handlers.ts` | Open: manual check by the maintainer |
| FR8.2 | Reaches AC8.2.2, which is not built | As AC8.2.2. AC8.2.1 and AC8.2.3 are built (U6) | u6-billing | as above | Open, with AC8.2.2 |
| NFR7 | Reaches AC8.2.2 | As AC8.2.2 | u6-billing | as above | Unverified in the matrix; open with AC8.2.2 |
| AC8.10.2 | No unit's `traceability.json` names it as built; it appears only in test and code comments as a boundary | Migration tests check that no table stores more than email, plan, status and saved searches: `tests/supabase/migrations/{billing,email-alerts,accounts-signals}.test.ts` | u1-accounts, u6-billing, u7-email-and-alerts | `supabase/migrations/*.sql` | Record gap only: tested, but not listed in a `traceability.json` |
| NFR6 | Reaches AC8.2.2 and AC8.10.2 | Card data stays at Stripe; minimal stored data (as AC8.10.2); privacy page (AC8.10.1, U4); export and delete (AC8.10.3 and AC8.10.4, U8) | U1, U4, U6, U7, U8 | as above | Met in the matrix; record gap through AC8.10.2 |
| NFR9 | No acceptance criterion maps to it | `signal_events` and `ops-health` (U1), payment signals (U6), email signals (U7), each with tests | U1, U6, U7 | `supabase/functions/_shared/ops/*`, `billing/*`, `notify/*` | Record gap only: tested; no AC in the stories |
| NFR10 | No acceptance criterion maps to it | A process target: Red-then-Green records in every unit's `code-summary.md`, the coverage floor met, `click-paths.cy.js` passing | all units | — | Record gap only: Met in the matrix |
| NFR11 | No acceptance criterion maps to it | A governance target: commits classified Normal with DCO sign-off; maintainer review at merge | the maintainer | — | Unverified: maintainer review at merge |

## Per-ID coverage

The full list, with the units and files that build each ID, is the sensor output:

```
aidlc engine sensor-traceability --stage build-and-test
```

It was run for this record. In summary:
- **U2:** AC1.1–AC1.6 and AC7.x.
- **U4:** AC1.7.1, AC2.x, AC3.x, AC6.1.1, AC8.10.1 and AC9.x.
- **U3 and U5:** AC4.x and AC5.x.
- **U6:** AC8.1, AC8.2.1, AC8.2.3, AC8.3, AC8.7, AC8.8 and AC8.9.
- **U1:** AC8.3, AC8.4 and AC8.8.
- **U7:** AC8.5 and AC8.12.
- **U8:** AC8.4, AC8.6, AC8.10.3, AC8.10.4 and AC8.11.
