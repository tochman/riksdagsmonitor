# Cross-unit traceability: US-0106 dashboard value review

**Verdict: PASS.** `aidlc engine sensor-traceability --stage build-and-test` (2026-12-11) reports every requirement and acceptance criterion as built or marked not applicable with its reason. Nothing is uncovered.

**One repair before the pass:** the first run reported AC2.1.3 (and so FR2.1) as not built, because U3's record pointed at `src/browser/dashboards/risk-dashboard.ts`, which U17 deleted. AC2.1.3 ("a part with no real source left is not shown") is now met by removing those parts outright, and `tests/public-pages/risk-page.test.ts` checks that none remain. U3's `traceability.json` now points there, and the second run passes.

## Requirements

| ID | Covered through | Owning units |
|---|---|---|
| FR1.1–FR1.8 | AC1.1.x–AC1.5.x | U1 framework, U2 profile foundation |
| FR2.1 | AC2.1.1–AC2.1.3 | U3 honest data (AC2.1.3 via U17's removal) |
| FR2.2 | AC3.1.x, AC4.1.x, AC5.1.x | U4, U5, U6 |
| FR2.3 | AC10.x, AC11.1.x, AC13.1.x | U11, U12, U14 |
| FR2.4 | AC1.4.x | U1 |
| FR2.5 | AC10.1.x | U11 |
| FR2.6 | AC3.1.x, AC11.2.x | U4, U12 |
| FR3.1, FR3.2 | AC3.1.x–AC6.1.x | U4–U7 |
| FR4.1–FR4.3, FR5.1 | AC7.1.x–AC16.1.x (FR4.3 also AC1.6.x) | U8–U17 |
| FR4.4 | AC16.1.x | U17 |
| FR6.1–FR6.7 | AC1.5.x, AC10.1.x, AC10.2.x, AC11.1.x, AC11.2.x, AC16.1.x | U2, U11, U12, U17 |
| FR7.1, FR7.2 | AC1.6.x | U1 (process, not code) |
| NFR1 | AC1.2.x–AC1.4.x | U1 |
| NFR2 | AC1.4.x, AC1.5.x | U1, U2 |
| NFR3 | AC1.4.x | U1 |
| NFR4 | AC1.2.x | U1 |
| NFR5 | AC1.6.x | U1 |
| NFR6 | AC10.2.x, AC11.2.x | U11, U12 |
| NFR7 | AC1.5.x, AC11.2.x | U2, U12 |

## Acceptance criteria by unit

| Unit | Criteria | Built in (examples) |
|---|---|---|
| U1 dashboard framework | AC1.1.1–AC1.4.4 built; AC1.6.1–AC1.6.3 N/A (process steps: maintainer review per dashboard, story status, showing data-forced changes) | `src/browser/dashboard-framework/*`, `scripts/build-dashboard-summaries/*` |
| U2 profile foundation | AC1.5.1–AC1.5.4 | `scripts/generate-content-pages/profiles.ts`, `src/browser/profiles/profile-view.ts` |
| U3 honest data | AC2.1.1–AC2.1.3 | `tests/dashboards/no-invented-values.test.ts`, `src/browser/shared/fallback-ui.ts`, `tests/public-pages/risk-page.test.ts` |
| U4 attendance | AC3.1.1–AC3.1.5 | `src/browser/dashboard-views/attendance*.ts`, `dashboards/attendance.html` |
| U5 close votes | AC4.1.1–AC4.1.4 | `src/browser/dashboard-views/close-votes.ts` |
| U6 government alignment | AC5.1.1–AC5.1.3 | `src/browser/dashboard-views/government-alignment.ts` |
| U7 committee workload | AC6.1.1–AC6.1.3 | `src/browser/dashboard-views/committee-workload.ts` |
| U8 parties | AC7.1.1–AC7.1.5 | `src/browser/dashboard-views/existing/parties*.ts` |
| U9 coalitions | AC8.1.1–AC8.1.4 | `src/browser/dashboard-views/existing/coalitions*.ts` |
| U10 committees | AC9.1.1–AC9.1.4 | `src/browser/dashboard-views/existing/committees.ts` |
| U11 ministers | AC10.1.1–AC10.2.5 | `src/browser/dashboard-views/existing/ministers*.ts`, `src/browser/profiles/minister-figures.ts` |
| U12 politician | AC11.1.1–AC11.2.6 | `src/browser/dashboard-views/existing/politician*.ts`, `src/browser/profiles/member-figures.ts` |
| U13 election cycle | AC12.1.1–AC12.1.4 | `src/browser/dashboard-views/existing/election-cycle.ts` |
| U14 pre-election | AC13.1.1–AC13.1.4 | `src/browser/dashboard-views/existing/pre-election.ts` |
| U15 seasonal patterns | AC14.1.1–AC14.1.4 | `src/browser/dashboard-views/existing/seasonal-patterns.ts` |
| U16 anomaly detection | AC15.1.1–AC15.1.4 | `src/browser/dashboard-views/existing/anomaly-detection*.ts` |
| U17 risk | AC16.1.1–AC16.1.5 | `src/browser/dashboard-views/existing/risk*.ts`, `scripts/build-dashboard-summaries/modules/risk.ts` |

The full per-ID list, with each target file, is the sensor's output for this run. Every unit's `construction/<unit>/code-generation/traceability.json` holds the evidence behind each row.

## Uncovered elements

None.
