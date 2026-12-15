/**
 * @module tests/newsroom/run-log/journal
 * @description The write-ahead call journal and its fold-in (U1 NFR1.2,
 * NFR7.2, BR3.2).
 */

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  JOURNAL_FILE,
  JournalFormatError,
  foldJournal,
  openJournal,
  readJournal,
} from '../../../scripts/newsroom/run-log/journal.js';
import type { ReservedLine, SettledLine } from '../../../scripts/newsroom/shared/types.js';
import { FAKE_KEY, makeCallRecord, makeRunDir, readText, removeRunDir } from '../helpers.js';

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

function reserved(callId: string, reservedMicros = 135_000): ReservedLine {
  return {
    type: 'reserved',
    callId,
    requestId: `req-${callId}`,
    agent: 'specialist:documents',
    kind: 'specialist',
    model: 'claude-sonnet-5-5',
    attempt: 1,
    reservedMicros,
  };
}

function settled(callId: string, costMicros = 9_000): SettledLine {
  return { type: 'settled', ...makeCallRecord({ callId, requestId: `req-${callId}`, costMicros }) };
}

function writeRaw(text: string): void {
  fs.writeFileSync(path.join(runDir, JOURNAL_FILE), text);
}

describe('openJournal', () => {
  it('appends whole lines and syncs each one to disk', () => {
    const fsync = vi.spyOn(fs, 'fsyncSync');
    const journal = openJournal(runDir);
    journal.append(reserved('c1'));
    journal.append(settled('c1'));
    journal.close();

    const text = readText(runDir, JOURNAL_FILE);
    expect(text.endsWith('\n')).toBe(true);
    const lines = text.trim().split('\n').map((line) => JSON.parse(line) as { type: string });
    expect(lines.map((line) => line.type)).toEqual(['reserved', 'settled']);
    expect(fsync).toHaveBeenCalledTimes(2);
  });

  it('appends to an existing journal instead of replacing it', () => {
    const first = openJournal(runDir);
    first.append(reserved('c1'));
    first.close();
    const second = openJournal(runDir);
    second.append(settled('c1'));
    second.close();
    expect(readJournal(runDir).lines).toHaveLength(2);
  });

  it('redacts a secret before writing', () => {
    const journal = openJournal(runDir);
    journal.append({ ...settled('c1'), errorType: `leak ${FAKE_KEY}` });
    journal.close();
    expect(readText(runDir, JOURNAL_FILE)).not.toContain(FAKE_KEY);
    expect(readText(runDir, JOURNAL_FILE)).toContain('[redacted]');
  });
});

describe('readJournal', () => {
  it('returns no lines when the journal does not exist', () => {
    expect(readJournal(runDir)).toEqual({ lines: [], tornLastLine: false });
  });

  it('skips a torn last line and notes it', () => {
    writeRaw(`${JSON.stringify(reserved('c1'))}\n{"type":"settled","callId":"c1","cost`);
    const contents = readJournal(runDir);
    expect(contents.lines).toHaveLength(1);
    expect(contents.tornLastLine).toBe(true);
  });

  it('fails on a torn middle line, naming the line', () => {
    writeRaw(`${JSON.stringify(reserved('c1'))}\n{"type":"sett\n${JSON.stringify(settled('c1'))}\n`);
    expect(() => readJournal(runDir)).toThrow(JournalFormatError);
    expect(() => readJournal(runDir)).toThrow(/line 2/);
  });

  it('fails on a whole line that is not a journal line', () => {
    writeRaw(`${JSON.stringify({ type: 'opened', callId: 'c1' })}\n${JSON.stringify(settled('c1'))}\n`);
    expect(() => readJournal(runDir)).toThrow(/line 1: type/);
  });
});

describe('foldJournal', () => {
  it('turns settled lines into call records', () => {
    writeRaw(`${JSON.stringify(reserved('c1'))}\n${JSON.stringify(settled('c1', 12_345))}\n`);
    const result = foldJournal(runDir, []);
    expect(result.added).toHaveLength(1);
    expect(result.added[0]).toMatchObject({ callId: 'c1', costMicros: 12_345, outcome: 'ok' });
    expect(result.added[0]).not.toHaveProperty('type');
  });

  it('books an unmatched reserved line at its full amount with error type job-ended', () => {
    writeRaw(`${JSON.stringify(reserved('c9', 620_000))}\n`);
    const [record] = foldJournal(runDir, []).added;
    expect(record).toMatchObject({
      callId: 'c9',
      reservedMicros: 620_000,
      costMicros: 620_000,
      estimatedCostUsd: 0.62,
      outcome: 'timeout',
      errorType: 'job-ended',
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it('changes nothing when the same journal is folded twice (dedup by callId)', () => {
    writeRaw(`${JSON.stringify(reserved('c1'))}\n${JSON.stringify(settled('c1'))}\n${JSON.stringify(reserved('c2'))}\n`);
    const first = foldJournal(runDir, []).added;
    const second = foldJournal(runDir, first).added;
    expect(first).toHaveLength(2);
    expect(second).toEqual([]);
  });

  it('counts a retry with a new callId separately', () => {
    const attempt1 = { ...settled('c1', 0), outcome: 'api-error' as const, errorType: 'rate_limit_error' };
    const attempt2 = { ...settled('c2', 9_000), requestId: 'req-c1', attempt: 2 };
    writeRaw(`${JSON.stringify(attempt1)}\n${JSON.stringify(attempt2)}\n`);
    const added = foldJournal(runDir, []).added;
    expect(added.map((record) => record.callId)).toEqual(['c1', 'c2']);
    expect(added.reduce((sum, record) => sum + record.costMicros, 0)).toBe(9_000);
  });

  it('reports a torn last line', () => {
    writeRaw(`${JSON.stringify(settled('c1'))}\n{"type":`);
    expect(foldJournal(runDir, []).tornLastLine).toBe(true);
  });
});
