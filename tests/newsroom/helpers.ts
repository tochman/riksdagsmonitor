/**
 * @module tests/newsroom/helpers
 * @description Typed builders and a temporary run folder for the U1 newsroom
 * tests (budget guard, gateway, run log). Every fixture is typed against the
 * production types, so a change of shape breaks the tests at compile time.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { CallRecord, PriceTable, RunLogRecord } from '../../scripts/newsroom/shared/types.js';

/** A fake API key in the shape of a real one; never a real secret. */
export const FAKE_KEY = 'sk-ant-test-0123456789abcdefABCDEF_fake-key';

/** Creates an empty run folder under the OS temp directory. */
export function makeRunDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'newsroom-u1-'));
}

/** Removes a run folder made by {@link makeRunDir}. */
export function removeRunDir(dir: string): void {
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Prices matching the shipped file: Sonnet 5.5 and Opus 5.5 list prices. */
export function makePriceTable(overrides: Partial<PriceTable> = {}): PriceTable {
  return {
    currency: 'USD',
    checkedOn: '2026-12-14',
    models: {
      'claude-sonnet-5-5': { inputPerMTok: 2, outputPerMTok: 10, cacheWritePerMTok: 2.5, cacheReadPerMTok: 0.1 },
      'claude-opus-5-5': { inputPerMTok: 4, outputPerMTok: 20, cacheWritePerMTok: 5, cacheReadPerMTok: 0.2 },
    },
    ...overrides,
  };
}

let callCounter = 0;

/** A settled call record with sensible defaults. */
export function makeCallRecord(overrides: Partial<CallRecord> = {}): CallRecord {
  callCounter += 1;
  return {
    callId: `call-${callCounter}`,
    requestId: `request-${callCounter}`,
    agent: 'specialist:documents',
    kind: 'specialist',
    model: 'claude-sonnet-5-5',
    attempt: 1,
    inputTokens: 1000,
    outputTokens: 500,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
    reservedMicros: 100_000,
    costMicros: 7_000,
    estimatedCostUsd: 0.007,
    outcome: 'ok',
    ...overrides,
  };
}

/** A version 1 run log as collect writes it. */
export function makeRunLog(overrides: Partial<RunLogRecord> = {}): RunLogRecord {
  return {
    schemaVersion: 1,
    runId: 'run-1',
    mode: 'scheduled',
    stopReason: 'none',
    callRecords: [],
    articles: [],
    jobs: [],
    notes: [],
    ...overrides,
  };
}

/** Writes a JSON value to a file in the run folder. */
export function writeJson(dir: string, name: string, value: unknown): void {
  fs.writeFileSync(path.join(dir, name), `${JSON.stringify(value, null, 2)}\n`);
}

/** Reads a JSON file from the run folder. */
export function readJson(dir: string, name: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as unknown;
}

/** Reads a text file from the run folder, or '' when it does not exist. */
export function readText(dir: string, name: string): string {
  const file = path.join(dir, name);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}
