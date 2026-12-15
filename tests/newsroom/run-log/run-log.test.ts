/**
 * @module tests/newsroom/run-log/run-log
 * @description The run log carried across collect, analyse and publish
 * (U1 BR3.1, BR3.2, BR3.3, BR3.5, BR3.6, NFR8.1).
 */

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { JOURNAL_FILE } from '../../../scripts/newsroom/run-log/journal.js';
import {
  RUN_LOG_ERROR_FILE,
  RUN_LOG_FILE,
  RunLogFormatError,
  RunLogVersionError,
  openRunLog,
  withRunLog,
  writeRunLogError,
} from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import {
  FAKE_KEY,
  makeCallRecord,
  makeRunDir,
  makeRunLog,
  readJson,
  readText,
  removeRunDir,
  writeJson,
} from '../helpers.js';

let runDir: string;
let clock: TestClock;

beforeEach(() => {
  runDir = makeRunDir();
  clock = new TestClock();
});

afterEach(() => {
  removeRunDir(runDir);
});

function readLog(): RunLogRecord {
  return readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
}

describe('openRunLog for collect', () => {
  it('creates a schemaVersion 1 log with no stop reason', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'run-42', mode: 'manual' });
    expect(log.record).toMatchObject({ schemaVersion: 1, runId: 'run-42', mode: 'manual', stopReason: 'none', callRecords: [] });
    log.close();
    const written = readLog();
    expect(written.jobs).toEqual([
      { name: 'collect', started: '2026-12-14T06:00:00.000Z', finished: '2026-12-14T06:00:00.000Z', exit: 'ok' },
    ]);
  });

  it('needs a run id and mode', () => {
    expect(() => openRunLog({ runDir, job: 'collect', clock })).toThrow(/runId and mode/);
  });

  it('sets the deadline 55 minutes after the job start', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' });
    expect(log.deadline - log.jobStart).toBe(55 * 60 * 1000);
  });
});

describe('openRunLog for analyse and publish', () => {
  it('reads the log and keeps earlier jobs and their fields', () => {
    const collect = openRunLog({ runDir, job: 'collect', clock, runId: 'run-1', mode: 'scheduled' });
    collect.setFields({ window: { start: '2026-12-13', end: '2026-12-14' }, documentCounts: { motion: 3 } });
    collect.close();

    const analyse = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 1 });
    analyse.recordArticles([{ type: 'motions', status: 'published' }]);
    analyse.close();

    const written = readLog();
    expect(written.window).toEqual({ start: '2026-12-13', end: '2026-12-14' });
    expect(written.documentCounts).toEqual({ motion: 3 });
    expect(written.articles).toEqual([{ type: 'motions', status: 'published' }]);
    expect(written.jobs.map((job) => job.name)).toEqual(['collect', 'analyse']);
  });

  it('refuses to overwrite the fields U1 owns through setFields', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' });
    expect(() => log.setFields({ stopReason: 'none' })).toThrow(/stopReason/);
  });

  it('writes run-log.error.json and leaves the log untouched on version 2', () => {
    writeJson(runDir, RUN_LOG_FILE, { ...makeRunLog(), schemaVersion: 2 });
    const before = readText(runDir, RUN_LOG_FILE);

    expect(() => openRunLog({ runDir, job: 'analyse', clock })).toThrow(RunLogVersionError);
    expect(readText(runDir, RUN_LOG_FILE)).toBe(before);
    expect(readJson(runDir, RUN_LOG_ERROR_FILE)).toEqual({
      job: 'analyse',
      at: '2026-12-14T06:00:00.000Z',
      errorType: 'version mismatch',
    });
  });

  it('fails with the field named when the log is malformed', () => {
    writeJson(runDir, RUN_LOG_FILE, { ...makeRunLog(), stopReason: 'tired' });
    expect(() => openRunLog({ runDir, job: 'publish', clock })).toThrow(RunLogFormatError);
    expect(readJson(runDir, RUN_LOG_ERROR_FILE)).toMatchObject({ errorType: 'invalid run log: stopReason' });
  });

  it('fails when the log is missing or not JSON', () => {
    expect(() => openRunLog({ runDir, job: 'analyse', clock })).toThrow(/missing/);
    fs.writeFileSync(path.join(runDir, RUN_LOG_FILE), '{not json');
    expect(() => openRunLog({ runDir, job: 'analyse', clock })).toThrow(/not JSON/);
  });

  it('folds an earlier job\'s journal in at start, once', () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog());
    const settledLine = { type: 'settled', ...makeCallRecord({ callId: 'k1', costMicros: 50_000 }) };
    fs.writeFileSync(path.join(runDir, JOURNAL_FILE), `${JSON.stringify(settledLine)}\n{"type":"res`);

    const log = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 1 });
    expect(log.record.callRecords.map((record) => record.callId)).toEqual(['k1']);
    expect(log.record.notes).toEqual(['journal-torn-line']);
    log.close();
    expect(readLog().callRecords).toHaveLength(1);
  });

  it('sets rerun-refused when analyse starts as run attempt 2 (BR3.6)', () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog());
    const log = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 2 });
    expect(log.stopReason).toBe('rerun-refused');
    expect(log.mayCallClaude()).toBe(false);
  });

  it('lets publish run on attempt 2', () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog());
    const log = openRunLog({ runDir, job: 'publish', clock, runAttempt: 2 });
    expect(log.stopReason).toBe('none');
    expect(log.mayCallClaude()).toBe(true);
  });

  it('blocks AI calls when an earlier job set a stop reason (BR3.3)', () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog({ stopReason: 'no-new-documents' }));
    const log = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 1 });
    expect(log.mayCallClaude()).toBe(false);
  });
});

describe('setStopReason', () => {
  it('sets the value once and never changes it back', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' });
    expect(log.setStopReason('time-limit')).toBe(true);
    expect(log.setStopReason('monthly-limit')).toBe(false);
    expect(log.setStopReason('none')).toBe(false);
    expect(log.stopReason).toBe('time-limit');
  });
});

describe('closeRunLog', () => {
  it('writes the log after a thrown error and rethrows it', async () => {
    class BrokenPipe extends Error {
      override name = 'BrokenPipe';
    }
    await expect(withRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' }, () => {
      throw new BrokenPipe(`failed with ${FAKE_KEY}`);
    })).rejects.toThrow(BrokenPipe);

    const written = readLog();
    expect(written.jobs[0]).toMatchObject({ name: 'collect', exit: 'error', errorType: 'BrokenPipe' });
    expect(readText(runDir, RUN_LOG_FILE)).not.toContain(FAKE_KEY);
  });

  it('returns the body result and closes with exit ok', async () => {
    const result = await withRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' }, () => 7);
    expect(result).toBe(7);
    expect(readLog().jobs[0].exit).toBe('ok');
  });

  it('folds the job\'s own journal and derives totals per agent and run', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' });
    const lines = [
      makeCallRecord({ callId: 'a', agent: 'writer', kind: 'writer', inputTokens: 100, outputTokens: 10, costMicros: 1_000 }),
      makeCallRecord({ callId: 'b', agent: 'writer', kind: 'writer', inputTokens: 200, outputTokens: 20, costMicros: 2_500 }),
      makeCallRecord({ callId: 'c', agent: 'translation', kind: 'translation', inputTokens: 50, outputTokens: 5, costMicros: 500 }),
    ].map((record) => JSON.stringify({ type: 'settled', ...record }));
    fs.writeFileSync(path.join(runDir, JOURNAL_FILE), `${lines.join('\n')}\n`);
    clock.setNow(Date.parse('2026-12-14T06:10:00.000Z'));
    log.close();

    const written = readLog();
    expect(written.callRecords).toHaveLength(3);
    expect(written.jobs[0].finished).toBe('2026-12-14T06:10:00.000Z');
    expect(written.totals?.label).toBe('list-price estimate');
    expect(written.totals?.byAgent.writer).toMatchObject({ calls: 2, inputTokens: 300, outputTokens: 30, costMicros: 3_500, estimatedCostUsd: 0.0035 });
    expect(written.totals?.run).toMatchObject({ calls: 3, costMicros: 4_000, estimatedCostUsd: 0.004 });
  });

  it('records an error type given at close', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' });
    log.addNote(`odd ${FAKE_KEY}`);
    log.close({ errorType: 'journal-write-failed' });
    const written = readLog();
    expect(written.jobs[0]).toMatchObject({ exit: 'error', errorType: 'journal-write-failed' });
    expect(written.notes).toEqual(['[redacted]']);
  });

  it('cannot be closed twice', () => {
    const log = openRunLog({ runDir, job: 'collect', clock, runId: 'r', mode: 'scheduled' });
    log.close();
    expect(() => log.close()).toThrow(/closed/);
  });
});

describe('writeRunLogError', () => {
  it('writes only the job, time and a redacted error type', () => {
    writeRunLogError(runDir, { job: 'publish', at: '2026-12-14T07:00:00.000Z', errorType: `x ${FAKE_KEY}` });
    expect(readJson(runDir, RUN_LOG_ERROR_FILE)).toEqual({ job: 'publish', at: '2026-12-14T07:00:00.000Z', errorType: '[redacted]' });
  });
});
