/**
 * @module Shared/Analytics/Forecast
 * @description Committee forecasts: the expected report week of an open matter (ParliamentAnalytics,
 * US8.11).
 */
import { normaliseCommittee } from './records.js';
import { addDays, daysBetween, isoWeek, termFor } from './periods.js';
import type { IsoWeek } from './periods.js';

/** A matter referred to a committee; `reportedOn` is `null` while it is still being handled. */
export interface CommitteeMatter {
  committee: string;
  receivedOn: string;
  reportedOn: string | null;
}

/** What a forecast is based on, shown next to it (AC8.11.2). */
export interface ForecastBasis {
  committee: string;
  term: string | null;
  medianDays: number | null;
  mattersCounted: number;
  minimumMatters: number;
}

export type ReportForecast =
  | { kind: 'forecast'; expectedOn: string; expectedWeek: IsoWeek; basis: ForecastBasis }
  | { kind: 'too-little-data'; basis: ForecastBasis };

/** Below this many reported matters in the term, no forecast is made (AC8.11.4). */
export const MIN_REPORTED_MATTERS = 5;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Forecast when an open matter will be reported: received date plus the median handling days of the
 * matters the same committee reported in the term the open matter was received in. Matters reported
 * before that term, or with a report date before their received date, are ignored.
 */
export function forecastReportWeek(open: CommitteeMatter, matters: readonly CommitteeMatter[]): ReportForecast {
  const committee = normaliseCommittee(open.committee);
  const term = termFor(open.receivedOn);
  const handlingDays: number[] = [];
  if (term) {
    for (const matter of matters) {
      if (matter.reportedOn === null || normaliseCommittee(matter.committee) !== committee) continue;
      if (matter.reportedOn < term.start || matter.reportedOn < matter.receivedOn) continue;
      handlingDays.push(daysBetween(matter.receivedOn, matter.reportedOn));
    }
  }
  const basis: ForecastBasis = {
    committee,
    term: term?.id ?? null,
    medianDays: null,
    mattersCounted: handlingDays.length,
    minimumMatters: MIN_REPORTED_MATTERS,
  };
  if (handlingDays.length < MIN_REPORTED_MATTERS) return { kind: 'too-little-data', basis };
  basis.medianDays = median(handlingDays);
  const expectedOn = addDays(open.receivedOn, Math.round(basis.medianDays));
  return { kind: 'forecast', expectedOn, expectedWeek: isoWeek(expectedOn), basis };
}
