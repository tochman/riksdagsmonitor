/**
 * @module scripts/newsroom/run-log/journal
 * @description The write-ahead call journal `call-journal.jsonl` (NFR1.2,
 * BR3.2). A `reserved` line is appended and synced to disk when a call is
 * admitted, before it is sent; a `settled` line follows when it ends. Folding
 * the journal into the run log pairs lines by `callId`: a `reserved` line with
 * no `settled` line is booked at its full amount, and a `callId` already in
 * the log is skipped, so folding twice changes nothing.
 */

import fs from 'node:fs';
import path from 'node:path';

import { microsToUsd } from '../claude/prices.js';
import type { CallRecord, JournalLine, ReservedLine } from '../shared/types.js';
import { checkJournalLine } from './guards.js';
import { redact } from './redact.js';

/** The journal's file name in the run folder. */
export const JOURNAL_FILE = 'call-journal.jsonl';

/** Something that takes journal lines; the budget guard writes through it. */
export interface JournalWriter {
  append(line: JournalLine): void;
}

/** A journal file open for appending. */
export interface FileJournal extends JournalWriter {
  close(): void;
}

/** The lines of a journal, and whether a torn last line was skipped. */
export interface JournalContents {
  lines: JournalLine[];
  tornLastLine: boolean;
}

/** A malformed journal line that is not the torn last line (NFR7.2). */
export class JournalFormatError extends Error {
  override name = 'JournalFormatError';
}

/**
 * Opens the journal in append mode. Each line is written with one
 * `writeSync` of the whole line and newline, then `fsyncSync`, so a line is
 * on disk before the call is sent and is either whole or the torn last line
 * of a killed job.
 */
export function openJournal(runDir: string): FileJournal {
  const fd = fs.openSync(path.join(runDir, JOURNAL_FILE), 'a');
  return {
    append(line: JournalLine): void {
      fs.writeSync(fd, `${JSON.stringify(redact(line))}\n`);
      fs.fsyncSync(fd);
    },
    close(): void {
      fs.closeSync(fd);
    },
  };
}

function parseLine(text: string): ReturnType<typeof checkJournalLine> {
  try {
    return checkJournalLine(JSON.parse(text) as unknown);
  } catch {
    return { ok: false, field: 'not JSON' };
  }
}

/**
 * Reads the journal. A torn last line is skipped and reported; any earlier
 * malformed line throws {@link JournalFormatError}.
 */
export function readJournal(runDir: string): JournalContents {
  const file = path.join(runDir, JOURNAL_FILE);
  if (!fs.existsSync(file)) return { lines: [], tornLastLine: false };
  const text = fs.readFileSync(file, 'utf8');
  const rows = text.split('\n');
  const endsWhole = rows[rows.length - 1] === '';
  if (endsWhole) rows.pop();
  const lines: JournalLine[] = [];
  let tornLastLine = false;
  for (const [index, row] of rows.entries()) {
    const result = parseLine(row);
    if (result.ok) {
      lines.push(result.value);
    } else if (index === rows.length - 1 && !endsWhole) {
      tornLastLine = true;
    } else {
      throw new JournalFormatError(`${JOURNAL_FILE} line ${index + 1}: ${result.field}`);
    }
  }
  return { lines, tornLastLine };
}

/** A call record for a call admitted but never settled (BR1.4, NFR1.2). */
function bookUnsettled(line: ReservedLine): CallRecord {
  const { type: _type, ...identity } = line;
  return {
    ...identity,
    inputTokens: 0,
    outputTokens: 0,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
    costMicros: line.reservedMicros,
    estimatedCostUsd: microsToUsd(line.reservedMicros),
    outcome: 'timeout',
    errorType: 'job-ended',
  };
}

/** The records of the journal not yet in `existing`, in journal order. */
export function foldJournal(runDir: string, existing: readonly CallRecord[]): { added: CallRecord[]; tornLastLine: boolean } {
  const { lines, tornLastLine } = readJournal(runDir);
  const known = new Set(existing.map((record) => record.callId));
  // A Map keeps first-seen order; a settled line replaces its reserved line.
  const byCall = new Map<string, CallRecord>();
  for (const line of lines) {
    if (known.has(line.callId)) continue;
    if (line.type === 'settled') {
      const { type: _type, ...record } = line;
      byCall.set(line.callId, record);
    } else if (!byCall.has(line.callId)) {
      byCall.set(line.callId, bookUnsettled(line));
    }
  }
  return { added: [...byCall.values()], tornLastLine };
}
