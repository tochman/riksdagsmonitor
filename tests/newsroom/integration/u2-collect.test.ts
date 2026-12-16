/**
 * @module tests/newsroom/integration/u2-collect.test
 * @description The collect job end to end over the recorded `search_dokument`
 * fixtures (US-0207, U2: FR1.1, BR5.1, ADR-004). Fake clients answer each
 * search with the rows recorded from the live server, and the run folder is
 * then read back through the `bundle/` readers exactly as U4 will: every
 * guard passes, every sha256 matches, and the run log's `collect` report
 * holds the counts.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readCollectReport } from '../../../scripts/newsroom/bundle/collect-report.js';
import { readBundle, readContext, readDocumentSet, sha256Hex } from '../../../scripts/newsroom/bundle/readers.js';
import { DOCUMENT_TYPES, DOKTYP_BY_TYPE, SPECIALIST_INPUT_BUDGET } from '../../../scripts/newsroom/bundle/types.js';
import { runCollectJob } from '../../../scripts/newsroom/collect/collector.js';
import type { SourceRow } from '../../../scripts/newsroom/collect/projection.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { FakeClients } from '../collect/fake-clients.js';
import { makeRunDir, readJson, removeRunDir } from '../helpers.js';

interface SearchFixture {
  traffar: number;
  rows: SourceRow[];
}

function fixtureRows(doktyp: string): SourceRow[] {
  const file = path.join(process.cwd(), 'tests/fixtures/newsroom', `search-dokument-${doktyp}.json`);
  return (JSON.parse(fs.readFileSync(file, 'utf8')) as SearchFixture).rows;
}

/** 06:00 in Stockholm on Saturday 2026-12-12. */
const RUN_AT = Date.parse('2026-12-12T05:00:00.000Z');
/**
 * The fixtures were recorded for 2026-12-01 to 2026-12-11. A hand start for
 * Thursday 2026-12-10 gives the window 2026-12-09, which holds propositions,
 * motions and interpellations and no committee report, so an empty type is
 * covered too; the other recorded dates are dropped as outside the window.
 */
const ENV = { NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: '2026-12-10' };

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

describe('collect over the recorded fixtures', () => {
  it('writes a run folder that U4 reads back with every guard and checksum passing', async () => {
    const recorded = Object.fromEntries(DOCUMENT_TYPES.map((type) => [DOKTYP_BY_TYPE[type], fixtureRows(DOKTYP_BY_TYPE[type])]));
    const window = { start: '2026-12-09', end: '2026-12-09' };
    const clients = new FakeClients({
      search: (params) => {
        const rows = recorded[params.doktyp] ?? [];
        return { rows, resultCount: rows.length };
      },
    });
    const clock = new TestClock(RUN_AT);
    const outcome = await clock.run(runCollectJob({ runDir, runId: 'run-int', env: ENV, clock, clients }));
    expect(outcome.exitCode).toBe(0);

    const bundle = readBundle(runDir);
    expect(bundle.window).toEqual({ ...window, basisDate: '2026-12-10' });
    expect(bundle.documentSets.map((entry) => entry.documentType)).toEqual([...DOCUMENT_TYPES]);
    expect(bundle.documentSets.map((entry) => entry.foundCount)).toEqual([1, 3, 0, 6]);

    const log = readJson(runDir, 'run-log.json') as RunLogRecord;
    const report = readCollectReport(log);
    expect(report?.outcome).toBe('complete');
    expect(report?.dateFilterIgnored).toBe(true);

    let total = 0;
    for (const [index, entry] of bundle.documentSets.entries()) {
      const set = readDocumentSet(runDir, entry);
      expect(sha256Hex(fs.readFileSync(path.join(runDir, entry.file)))).toBe(entry.sha256);
      expect(set.estimatedTokens).toBeLessThanOrEqual(SPECIALIST_INPUT_BUDGET.documentSet);
      for (const doc of set.included) expect(doc.published).toBe(window.start);
      expect(report?.types[index]).toMatchObject({
        documentType: entry.documentType,
        foundCount: entry.foundCount,
        includedCount: entry.includedCount,
        leftOutCount: entry.leftOutCount,
      });
      total += entry.foundCount;
    }
    expect(total).toBeGreaterThan(0);

    const digests = readContext(runDir, bundle);
    expect(digests.map((digest) => digest.name)).toEqual(['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe']);
    expect(log.callRecords).toEqual([]);
    expect(log.stopReason).toBe('none');
  });
});
