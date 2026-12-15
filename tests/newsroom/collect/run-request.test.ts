/**
 * @module tests/newsroom/collect/run-request.test
 * @description The run request and window (US-0207, U2: BR1.1 to BR1.3,
 * NFR4.7, FR1.3, FR8.1). One test per worked window example, one per bad
 * input, and the run date taken in Europe/Stockholm around midnight UTC.
 */

import { describe, expect, it } from 'vitest';

import {
  InvalidRunRequest,
  basisDateOf,
  computeWindow,
  parseRunRequest,
  runModeOf,
  stockholmDate,
} from '../../../scripts/newsroom/collect/run-request.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';

/** A clock at 06:00 Stockholm summer time on Tuesday 2026-10-06. */
function tuesdayMorning(): TestClock {
  return new TestClock(Date.parse('2026-10-06T04:00:00.000Z'));
}

describe('computeWindow (BR1.1 worked examples)', () => {
  it('Monday covers Friday to Sunday', () => {
    expect(computeWindow('2026-10-05')).toEqual({ start: '2026-10-02', end: '2026-10-04', basisDate: '2026-10-05' });
  });

  it('Tuesday covers the day before', () => {
    expect(computeWindow('2026-10-06')).toEqual({ start: '2026-10-05', end: '2026-10-05', basisDate: '2026-10-06' });
  });

  it('Saturday, by hand, covers Friday', () => {
    expect(computeWindow('2026-10-10')).toEqual({ start: '2026-10-09', end: '2026-10-09', basisDate: '2026-10-10' });
  });

  it('Sunday, by hand, covers Friday to Saturday', () => {
    expect(computeWindow('2026-10-11')).toEqual({ start: '2026-10-09', end: '2026-10-10', basisDate: '2026-10-11' });
  });

  it('covers the number of days asked for, up to the day before', () => {
    expect(computeWindow('2026-12-15', 7)).toEqual({ start: '2026-12-08', end: '2026-12-14', basisDate: '2026-12-15' });
    expect(computeWindow('2026-10-05', 1)).toEqual({ start: '2026-10-04', end: '2026-10-04', basisDate: '2026-10-05' });
  });

  it('crosses a month and a year end', () => {
    expect(computeWindow('2027-01-04')).toEqual({ start: '2027-01-01', end: '2027-01-03', basisDate: '2027-01-04' });
  });
});

describe('parseRunRequest', () => {
  it('reads a scheduled run and uses the run date as the basis', () => {
    const clock = tuesdayMorning();
    const request = parseRunRequest({ NEWSROOM_TRIGGER: 'scheduled' }, clock);
    expect(request).toEqual({ trigger: 'scheduled', election: false });
    expect(basisDateOf(request, clock)).toBe('2026-10-06');
    expect(runModeOf(request)).toBe('scheduled');
  });

  it('uses a hand-start date as the basis date (BR1.2)', () => {
    const clock = tuesdayMorning();
    const request = parseRunRequest({ NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: '2026-10-05', NEWSROOM_ELECTION: 'true' }, clock);
    expect(request).toEqual({ trigger: 'manual', date: '2026-10-05', election: true });
    expect(basisDateOf(request, clock)).toBe('2026-10-05');
    expect(runModeOf(request)).toBe('election');
  });

  it('accepts the run date itself and empty optional inputs', () => {
    const request = parseRunRequest({ NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: '2026-10-06', NEWSROOM_ELECTION: '' }, tuesdayMorning());
    expect(request).toEqual({ trigger: 'manual', date: '2026-10-06', election: false });
  });

  it('fails on a date after the run date', () => {
    expect(() => parseRunRequest({ NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: '2026-10-07' }, tuesdayMorning()))
      .toThrow(new InvalidRunRequest('invalid date'));
  });

  it('fails on a malformed date and on a date that does not exist', () => {
    for (const date of ['06/10/2026', '2026-10-6', '2026-02-30', 'yesterday']) {
      expect(() => parseRunRequest({ NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: date }, tuesdayMorning())).toThrow('invalid date');
    }
  });

  it('fails on a bad election flag and a bad or missing trigger', () => {
    expect(() => parseRunRequest({ NEWSROOM_TRIGGER: 'manual', NEWSROOM_ELECTION: 'yes' }, tuesdayMorning())).toThrow('invalid election flag');
    expect(() => parseRunRequest({ NEWSROOM_TRIGGER: 'cron' }, tuesdayMorning())).toThrow('invalid trigger');
    expect(() => parseRunRequest({}, tuesdayMorning())).toThrow(InvalidRunRequest);
  });

  it('reads a number of days from 1 to 14 on a run started by hand only', () => {
    const daysOf = (value: string, trigger = 'manual'): number | undefined => parseRunRequest({ NEWSROOM_TRIGGER: trigger, NEWSROOM_DAYS: value }, tuesdayMorning()).days;
    expect([daysOf('1'), daysOf('7'), daysOf('14'), daysOf(''), daysOf('7', 'scheduled')]).toEqual([1, 7, 14, undefined, undefined]);
    for (const value of ['0', '15', '-1', '1.5', '7 days', '07', '1e1']) expect(() => daysOf(value)).toThrow(new InvalidRunRequest('invalid number of days'));
  });

  it('ignores the election flag on a scheduled run (BR1.3)', () => {
    const request = parseRunRequest({ NEWSROOM_TRIGGER: 'scheduled', NEWSROOM_ELECTION: 'true' }, tuesdayMorning());
    expect(request.election).toBe(false);
    expect(runModeOf(request)).toBe('scheduled');
  });
});

describe('stockholmDate', () => {
  it('takes the run date in Europe/Stockholm around midnight UTC, summer and winter', () => {
    expect(stockholmDate(Date.parse('2026-10-05T21:30:00.000Z'))).toBe('2026-10-05');
    expect(stockholmDate(Date.parse('2026-10-05T22:30:00.000Z'))).toBe('2026-10-06');
    expect(stockholmDate(Date.parse('2026-12-13T22:59:00.000Z'))).toBe('2026-12-13');
    expect(stockholmDate(Date.parse('2026-12-13T23:30:00.000Z'))).toBe('2026-12-14');
  });

  it('accepts a hand-start date equal to the Stockholm run date just after midnight', () => {
    const clock = new TestClock(Date.parse('2026-10-05T22:30:00.000Z'));
    expect(parseRunRequest({ NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: '2026-10-06' }, clock).date).toBe('2026-10-06');
  });
});
