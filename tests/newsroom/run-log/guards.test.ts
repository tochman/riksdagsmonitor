/**
 * @module tests/newsroom/run-log/guards
 * @description Type guards for the price file, the run log and journal lines
 * (U1 NFR7.2, BR3.1, BR3.2).
 */

import { describe, expect, it } from 'vitest';

import {
  checkJournalLine,
  checkPriceTable,
  checkRunLogRecord,
  isJournalLine,
  isPriceTable,
  isRunLogRecord,
} from '../../../scripts/newsroom/run-log/guards.js';
import { makeCallRecord, makePriceTable, makeRunLog } from '../helpers.js';

describe('isPriceTable', () => {
  it('accepts the shipped shape', () => {
    expect(isPriceTable(makePriceTable())).toBe(true);
  });

  it('rejects a table missing a model in use and names it', () => {
    const table = makePriceTable();
    const { 'claude-opus-5-5': _dropped, ...onlySonnet } = table.models;
    const result = checkPriceTable({ ...table, models: onlySonnet });
    expect(result).toEqual({ ok: false, field: 'models.claude-opus-5-5' });
  });

  it('rejects a negative price', () => {
    const table = makePriceTable();
    const sonnet = { ...table.models['claude-sonnet-5-5'], outputPerMTok: -1 };
    const result = checkPriceTable({ ...table, models: { ...table.models, 'claude-sonnet-5-5': sonnet } });
    expect(result).toEqual({ ok: false, field: 'models.claude-sonnet-5-5.outputPerMTok' });
  });

  it('rejects a currency other than USD', () => {
    expect(checkPriceTable({ ...makePriceTable(), currency: 'SEK' })).toEqual({ ok: false, field: 'currency' });
  });

  it('rejects a value that is not an object, and a missing checkedOn date', () => {
    expect(isPriceTable(null)).toBe(false);
    expect(isPriceTable('prices')).toBe(false);
    expect(checkPriceTable({ ...makePriceTable(), checkedOn: 'yesterday' })).toEqual({ ok: false, field: 'checkedOn' });
  });
});

describe('isRunLogRecord', () => {
  it('accepts a version 1 log with call records and extra fields from other jobs', () => {
    const log = { ...makeRunLog({ callRecords: [makeCallRecord()] }), window: { start: 'a', end: 'b' } };
    expect(isRunLogRecord(log)).toBe(true);
  });

  it('rejects schemaVersion 2', () => {
    expect(checkRunLogRecord({ ...makeRunLog(), schemaVersion: 2 })).toEqual({ ok: false, field: 'schemaVersion' });
  });

  it('rejects an unknown stopReason', () => {
    expect(checkRunLogRecord({ ...makeRunLog(), stopReason: 'tired' })).toEqual({ ok: false, field: 'stopReason' });
  });

  it('rejects a call record with an unknown outcome and names its index', () => {
    const bad = { ...makeCallRecord(), outcome: 'maybe' };
    expect(checkRunLogRecord({ ...makeRunLog(), callRecords: [makeCallRecord(), bad] }))
      .toEqual({ ok: false, field: 'callRecords[1].outcome' });
  });

  it('rejects a job entry with an unknown job name', () => {
    const jobs = [{ name: 'deploy', started: '2026-12-14T00:00:00.000Z' }];
    expect(checkRunLogRecord({ ...makeRunLog(), jobs })).toEqual({ ok: false, field: 'jobs[0].name' });
  });
});

describe('isJournalLine', () => {
  it('accepts a reserved line', () => {
    const line = {
      type: 'reserved',
      callId: 'c1',
      requestId: 'r1',
      agent: 'writer',
      kind: 'writer',
      model: 'claude-opus-5-5',
      attempt: 1,
      reservedMicros: 520_000,
    };
    expect(isJournalLine(line)).toBe(true);
  });

  it('accepts a settled line', () => {
    expect(isJournalLine({ type: 'settled', ...makeCallRecord() })).toBe(true);
  });

  it('rejects an unknown type', () => {
    expect(checkJournalLine({ type: 'opened', callId: 'c1' })).toEqual({ ok: false, field: 'type' });
  });

  it('rejects a settled line with a fractional cost or an attempt above 3', () => {
    expect(checkJournalLine({ type: 'settled', ...makeCallRecord({ costMicros: 1.5 }) }))
      .toEqual({ ok: false, field: 'costMicros' });
    expect(checkJournalLine({ type: 'settled', ...makeCallRecord({ attempt: 4 }) }))
      .toEqual({ ok: false, field: 'attempt' });
  });
});
