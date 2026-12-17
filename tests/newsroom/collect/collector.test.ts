/**
 * @module tests/newsroom/collect/collector.test
 * @description The collect job end to end over a fake `CollectClients`
 * (US-0207, U2: FR1.1 to FR1.7, FR9.2, BR2.1, BR2.4, BR3.2 to BR3.4, BR4.1
 * to BR4.3, NFR2.4, NFR2.6, NFR2.8, NFR3.3, NFR3.4, NFR8.2 to NFR8.4). Each
 * test uses its own temporary run folder and U1's real run log.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isCollectReport, type CollectReport } from '../../../scripts/newsroom/bundle/collect-report.js';
import { readBundle, readDocumentSet, readElection, sha256Hex } from '../../../scripts/newsroom/bundle/readers.js';
import type { SearchParams } from '../../../scripts/newsroom/collect/clients.js';
import { runCollectJob, type CollectJobOptions } from '../../../scripts/newsroom/collect/collector.js';
import { reasonLine, renderCollectSummary } from '../../../scripts/newsroom/collect/summary.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeCollectReport } from '../bundle/builders.js';
import { makeRunDir, readJson, removeRunDir } from '../helpers.js';
import { FakeClients, makeDetails, makeRows, type FakeOptions } from './fake-clients.js';

/** 06:00 in Stockholm on Tuesday 2026-10-06; the window is 2026-10-05. */
const TUESDAY = Date.parse('2026-10-06T04:00:00.000Z');
const SCHEDULED = { NEWSROOM_TRIGGER: 'scheduled' };

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

function oneOfEach(): FakeOptions['rows'] {
  return { prop: makeRows('prop', 1), mot: makeRows('mot', 2), bet: makeRows('bet', 2), ip: makeRows('ip', 1) };
}

async function run(clients: FakeClients, overrides: Partial<CollectJobOptions> = {}): Promise<{ report: CollectReport; exitCode: number; clock: TestClock; summary: string }> {
  const clock = new TestClock(TUESDAY);
  const outcome = await clock.run(runCollectJob({ runDir, runId: 'run-1', env: SCHEDULED, clock, clients, ...overrides }));
  return { report: outcome.report, exitCode: outcome.exitCode, clock, summary: outcome.summary };
}

function runLog(): RunLogRecord {
  return readJson(runDir, 'run-log.json') as RunLogRecord;
}

function windowSearches(clients: FakeClients): SearchParams[] {
  return clients.searches.filter((params) => params.sok === undefined && params.from_date !== '2026-09-13');
}

describe('searching (BR2.1, BR3.3, NFR3.4)', () => {
  it('makes one search per type, in the fixed order, with the window and limit 500', async () => {
    const clients = new FakeClients({ rows: oneOfEach() });
    const { exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(windowSearches(clients)).toEqual(['prop', 'mot', 'bet', 'ip'].map((doktyp) => ({ doktyp, from_date: '2026-10-05', to_date: '2026-10-05', limit: 500 })));
  });

  it('wakes the server first and fetches the votes before the searches', async () => {
    const clients = new FakeClients({ rows: oneOfEach() });
    await run(clients);
    expect(clients.calls[0]).toBe('wake');
    expect(clients.calls.indexOf('votes')).toBeLessThan(clients.calls.findIndex((call) => call.startsWith('search:')));
  });

  it('retries a thrown search once after 20 s and goes on when the retry succeeds', async () => {
    const clients = new FakeClients({
      search: (params, attempt) => (params.doktyp === 'mot' && attempt === 1 ? new Error('socket hang up') : { rows: makeRows(params.doktyp, 1), resultCount: 1 }),
    });
    const { exitCode, clock } = await run(clients);
    expect(exitCode).toBe(0);
    expect(clock.sleeps).toContain(20_000);
    expect(windowSearches(clients).filter((params) => params.doktyp === 'mot')).toHaveLength(2);
  });

  it('fails the job when the retry throws too, and still writes the report in finally', async () => {
    const clients = new FakeClients({
      search: (params) => (params.doktyp === 'mot' ? new Error('MCP server error: 502') : { rows: makeRows(params.doktyp, 1), resultCount: 1 }),
    });
    const { exitCode, report } = await run(clients);
    expect(exitCode).toBe(1);
    expect(report.outcome).toBe('failed');
    expect(report.reason).toBe('search-failed: motions Error');
    expect(windowSearches(clients).filter((params) => params.doktyp === 'mot')).toHaveLength(2);
    expect(windowSearches(clients).some((params) => params.doktyp === 'bet')).toBe(false);
    const log = runLog();
    expect(isCollectReport(log.collect)).toBe(true);
    expect(log.jobs[0]).toMatchObject({ name: 'collect', exit: 'error', errorType: 'TypeSearchFailed' });
    expect(fs.existsSync(path.join(runDir, 'run-log.error.json'))).toBe(true);
    expect(fs.existsSync(path.join(runDir, 'bundle.json'))).toBe(false);
  });

  it('treats zero rows as a real empty type and 500 rows as truncated', async () => {
    const clients = new FakeClients({
      search: (params) => (params.doktyp === 'mot' ? { rows: makeRows('mot', 500), resultCount: 500 } : { rows: params.doktyp === 'ip' ? [] : makeRows(params.doktyp, 1), resultCount: params.doktyp === 'ip' ? 0 : 1 }),
    });
    const { exitCode, report } = await run(clients);
    expect(exitCode).toBe(0);
    const bundle = readBundle(runDir);
    expect(bundle.documentSets.find((entry) => entry.documentType === 'interpellations')).toMatchObject({ foundCount: 0, truncated: false });
    expect(bundle.documentSets.find((entry) => entry.documentType === 'motions')).toMatchObject({ foundCount: 500, truncated: true });
    expect(report.types.find((type) => type.documentType === 'motions')?.truncated).toBe(true);
    expect(runLog().notes).toContain('truncated:motions');
  });

  it('drops rows outside the window and sets dateFilterIgnored', async () => {
    const rows = { ...oneOfEach(), mot: [...makeRows('mot', 1), ...makeRows('mot', 2, '2026-09-30').map((row) => ({ ...row, dok_id: `OLD${String(row.dok_id)}` }))] };
    const { report } = await run(new FakeClients({ rows }));
    expect(report.dateFilterIgnored).toBe(true);
    expect(report.types.find((type) => type.documentType === 'motions')?.foundCount).toBe(1);
  });
});

describe('details (NFR2.4, NFR2.8)', () => {
  it('fetches 4 at a time: with every call hanging, only 4 start before the details budget', async () => {
    const clients = new FakeClients({ rows: { mot: makeRows('mot', 20) }, details: () => 'never' });
    const { report, exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(clients.calls.filter((call) => call.startsWith('details:'))).toHaveLength(4);
    expect(report.phaseBudgetsHit).toContain('details');
    const motions = readBundle(runDir).documentSets.find((entry) => entry.documentType === 'motions');
    expect(motions).toMatchObject({ foundCount: 20, includedCount: 0, leftOutCount: 20 });
  });

  it('stops a type at 27,000 estimated tokens of fetched documents', async () => {
    const clients = new FakeClients({ rows: { mot: makeRows('mot', 100) }, details: (dokId) => makeDetails(dokId, 9_000) });
    await run(clients);
    const calls = clients.detailsCallsFor('mot');
    expect(calls).toBeGreaterThanOrEqual(15);
    expect(calls).toBeLessThan(26);
    const set = readDocumentSet(runDir, readBundle(runDir).documentSets[1]);
    expect(set.foundCount).toBe(100);
    expect(set.estimatedTokens).toBeLessThanOrEqual(18_000);
  });

  it('caps each type at 50 calls, and never passes unused calls on', async () => {
    const full = (doktyp: string) => ({ rows: makeRows(doktyp, 500), resultCount: 500 });
    const clients = new FakeClients({
      search: (params) => (params.doktyp === 'mot' ? { rows: makeRows('mot', 3), resultCount: 3 } : full(params.doktyp)),
      details: (dokId) => makeDetails(dokId, 10),
    });
    const { report } = await run(clients);
    expect(['prop', 'mot', 'bet', 'ip'].map((doktyp) => clients.detailsCallsFor(doktyp))).toEqual([50, 3, 50, 50]);
    expect(report.types.map((type) => type.detailsCalls)).toEqual([50, 3, 50, 50]);
  });

  it('keeps a document with its metadata when its details call fails', async () => {
    const clients = new FakeClients({ rows: oneOfEach(), details: (dokId) => (dokId === 'MOT1' ? new Error('timeout') : makeDetails(dokId)) });
    await run(clients);
    const set = readDocumentSet(runDir, readBundle(runDir).documentSets[1]);
    const mot1 = set.included.find((doc) => doc.dokId === 'MOT1');
    expect(mot1?.fullTextExcerpt).toBeUndefined();
    expect(mot1?.summary).toBe('Sammanfattning 1');
    expect(set.included.find((doc) => doc.dokId === 'MOT2')?.fullTextExcerpt).toBeDefined();
  });
});

describe('votes and scoring (NFR3.3, NFR3.4, BR2.5)', () => {
  it('gives a committee report its vote points from the votes phase', async () => {
    const clients = new FakeClients({ rows: oneOfEach(), votes: () => [{ rm: '2026/27', beteckning: '1', title: '', hadReservations: true, points: [], withoutVote: [] }] });
    await run(clients);
    const set = readDocumentSet(runDir, readBundle(runDir).documentSets[2]);
    expect(set.included.find((doc) => doc.dokId === 'BET1')?.significanceParts).toEqual(expect.arrayContaining(['voted in the window +2', 'vote with reservations +1']));
    expect(set.included.find((doc) => doc.dokId === 'BET2')?.significanceParts).not.toContain('voted in the window +2');
  });

  it('retries the votes once after 20 s, then marks the votes source failed and gives no vote points', async () => {
    const clients = new FakeClients({ rows: oneOfEach(), votes: () => new Error('timeout') });
    const { report, exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(clients.calls.filter((call) => call === 'votes')).toHaveLength(2);
    expect(report.failedSources).toContain('votes');
    const bundle = readBundle(runDir);
    expect(bundle.contextSources.find((source) => source.name === 'votes')).toMatchObject({ status: 'failed' });
    expect(readDocumentSet(runDir, bundle.documentSets[2]).included.every((doc) => !doc.significanceParts.includes('voted in the window +2'))).toBe(true);
  });
});

describe('context (BR3.2, BR3.4)', () => {
  it('notes a failed context source and goes on', async () => {
    const clients = new FakeClients({ rows: oneOfEach(), imf: new Error('IMF HTTP 503') });
    const { report, exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(report.failedSources).toEqual(['imf']);
    const bundle = readBundle(runDir);
    expect(bundle.contextSources.map((source) => [source.name, source.status])).toEqual([
      ['votes', 'ok'], ['calendar', 'ok'], ['imf', 'failed'], ['scb', 'ok'], ['riksbank', 'ok'], ['europe', 'ok'],
    ]);
    expect(fs.existsSync(path.join(runDir, 'context/imf.json'))).toBe(false);
    expect(fs.existsSync(path.join(runDir, 'context/scb.json'))).toBe(true);
  });

  it('writes digests that hold no markup and stay under the cap', async () => {
    const clients = new FakeClients({ rows: oneOfEach(), riksbank: [{ kind: 'repo-rate-path', url: 'https://www.riksbank.se/x', title: '<b>Rate</b>', text: `<p>${'r'.repeat(10_000)}</p>` }] });
    await run(clients);
    const file = readJson(runDir, 'context/riksbank.json') as { digest: string };
    expect(file.digest).not.toMatch(/[<>]/);
    expect(file.digest.length).toBeLessThanOrEqual(3_000);
  });
});

describe('stops (BR2.4, BR3.1)', () => {
  it('stops with no-new-documents on a day with only planned reports', async () => {
    const clients = new FakeClients({ rows: { bet: makeRows('bet', 3).map((row) => ({ ...row, status: 'planerat' })) } });
    const { exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(runLog().stopReason).toBe('no-new-documents');
    expect(runLog().notes).toContain('planned:committeeReports');
  });

  it('stops with no-new-documents, fetches no context and still writes the bundle', async () => {
    const clients = new FakeClients({ rows: {} });
    const { report, exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(runLog().stopReason).toBe('no-new-documents');
    expect(report.outcome).toBe('stopped');
    expect(clients.calls.some((call) => ['calendar', 'imf', 'scb', 'riksbank', 'europe'].includes(call))).toBe(false);
    const bundle = readBundle(runDir);
    expect(bundle.documentSets.every((entry) => entry.foundCount === 0)).toBe(true);
    expect(bundle.contextSources.filter((source) => source.status === 'skipped').map((source) => source.name)).toEqual(['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe']);
  });

  it('asks a context source once more when it fails', async () => {
    const clients = new FakeClients({ rows: oneOfEach() });
    let asked = 0;
    const calendar = clients.fetchCalendar.bind(clients);
    clients.fetchCalendar = () => {
      asked += 1;
      return asked === 1 ? Promise.reject(new Error('timeout')) : calendar();
    };
    await run(clients);
    expect(asked).toBe(2);
    expect(readBundle(runDir).contextSources.find((source) => source.name === 'calendar')?.status).toBe('ok');
  });

  it('stops with mcp-unavailable when the server stays down, with no search and no bundle', async () => {
    const clients = new FakeClients({ wake: { ok: false, tries: 6 } });
    const { report, exitCode } = await run(clients);
    expect(exitCode).toBe(0);
    expect(runLog().stopReason).toBe('mcp-unavailable');
    expect(report).toMatchObject({ outcome: 'stopped', wakeTries: 6, reason: 'mcp-unavailable: no tools list after 6 tries' });
    expect(clients.calls).toEqual(['wake']);
    expect(fs.existsSync(path.join(runDir, 'bundle.json'))).toBe(false);
  });

  it('fails on an invalid request before any network call', async () => {
    const clients = new FakeClients();
    const { report, exitCode } = await run(clients, { env: { NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: '2026-10-07' } });
    expect(exitCode).toBe(1);
    expect(clients.calls).toEqual([]);
    expect(report.reason).toBe('invalid-request: invalid date');
    expect(runLog().stopReason).toBe('none');
  });

  it('stops before anything when bundle.json already exists, leaving the folder untouched', async () => {
    fs.writeFileSync(path.join(runDir, 'bundle.json'), 'old');
    const clients = new FakeClients();
    const { exitCode, report } = await run(clients);
    expect(exitCode).toBe(1);
    expect(report.reason).toBe('bundle-exists: bundle.json already exists');
    expect(clients.calls).toEqual([]);
    expect(fs.readdirSync(runDir)).toEqual(['bundle.json']);
  });

  it('makes no Claude call (NFR2.5)', async () => {
    await run(new FakeClients({ rows: oneOfEach() }));
    expect(runLog().callRecords).toEqual([]);
  });
});

describe('election run (BR4.1 to BR4.3)', () => {
  const RESULT = new TextEncoder().encode(JSON.stringify({ valdag: '2026-09-13', partier: [{ parti: 'S', andelRoster: '33,1', mandat: 115, mandatForandring: 8 }] }));
  const VALSE = 'https://resultat.val.se/rd/2026/result.json';

  function electionClients(): FakeClients {
    return new FakeClients({
      valse: () => RESULT,
      text: () => ({ text: '§ 1 Bordläggning av förslag till statsminister\n\nTalmannen föreslår en statsminister.\n\n§ 2 Beslut\n\nFiU1 Statens budget 2027 – Rambeslutet\n\nVotering:\n\n176 för utskottet\n\n§ 3 Val' }),
      search: (params) => {
        if (params.sok !== undefined) return { rows: makeRows('prot', 1, '2026-10-01', { dok_id: `PROT${params.sok.length}`, titel: params.sok }), resultCount: 1 };
        if (params.from_date === '2026-09-13') return { rows: makeRows(params.doktyp, 30, '2026-09-20').map((row) => ({ ...row, dok_id: `E${String(row.dok_id)}` })), resultCount: 30 };
        return { rows: makeRows(params.doktyp, 1), resultCount: 1 };
      },
    });
  }

  const ELECTION_ENV = { NEWSROOM_TRIGGER: 'manual', NEWSROOM_ELECTION: 'true' };

  it('keeps the val.se files with their sha256 and sends the parsed seat summary', async () => {
    const { exitCode } = await run(electionClients(), { env: ELECTION_ENV, valseUrls: [VALSE] });
    expect(exitCode).toBe(0);
    const bundle = readBundle(runDir);
    expect(bundle.electionMode).toBe(true);
    const election = readElection(runDir, bundle);
    const kept = election?.context.resultFiles[0];
    expect(kept?.url).toBe(VALSE);
    expect(kept?.sha256).toBe(sha256Hex(fs.readFileSync(path.join(runDir, kept?.file ?? 'missing'))));
    expect(election?.summary?.parties).toEqual([{ party: 'S', voteShare: 33.1, seats: 115, seatChange: 8 }]);
  });

  it('gathers the formation documents and one combined set since election day under 18,000', async () => {
    const clients = electionClients();
    await run(clients, { env: ELECTION_ENV, valseUrls: [VALSE] });
    const election = readElection(runDir, readBundle(runDir));
    expect(election?.context.formationDocuments.length).toBeGreaterThan(0);
    expect(election?.context.formationDocuments.some((doc) => doc.fullTextExcerpt?.includes('176 för utskottet'))).toBe(true);
    expect(election?.context.documentsSinceElection.documentType).toBe('election-cycle');
    expect(election?.context.documentsSinceElection.foundCount).toBe(120);
    expect(election?.context.estimatedTokens).toBeLessThanOrEqual(18_000);
    const combined = clients.searches.filter((params) => params.from_date === '2026-09-13' && params.sok === undefined);
    expect(combined.map((params) => [params.doktyp, params.to_date])).toEqual([['prop', '2026-10-05'], ['mot', '2026-10-05'], ['bet', '2026-10-05'], ['ip', '2026-10-05']]);
    expect(clients.calls.filter((call) => call.startsWith('details:E')).length).toBeLessThanOrEqual(50);
  });

  it('marks val.se failed when no address answers or the file cannot be parsed, and goes on', async () => {
    const clients = new FakeClients({ rows: oneOfEach(), valse: () => new TextEncoder().encode('<html>not yet</html>') });
    const { report, exitCode } = await run(clients, { env: ELECTION_ENV, valseUrls: [VALSE] });
    expect(exitCode).toBe(0);
    expect(report.failedSources).toContain('valse');
    expect(readElection(runDir, readBundle(runDir))?.summary).toBeUndefined();
  });

  it('ignores the election flag on a scheduled run', async () => {
    const clients = electionClients();
    await run(clients, { env: { NEWSROOM_TRIGGER: 'scheduled', NEWSROOM_ELECTION: 'true' }, valseUrls: [VALSE] });
    expect(readBundle(runDir).electionMode).toBe(false);
    expect(clients.calls.some((call) => call.startsWith('valse:'))).toBe(false);
  });
});

describe('reasons and the job summary (NFR8.3, NFR8.4)', () => {
  it('keeps every reason line at most 200 characters and redacted', () => {
    expect(reasonLine('search-failed', 'x'.repeat(500)).length).toBeLessThanOrEqual(200);
    expect(reasonLine('search-failed', 'motions\nError')).toBe('search-failed: motions Error');
    expect(reasonLine('context-failed', 'key sk-ant-api03-abcdef')).toBe('context-failed: [redacted]');
  });

  it('renders the window, one row per type and the failed sources', () => {
    const report = makeCollectReport({
      types: [
        { documentType: 'propositions', foundCount: 2, includedCount: 2, leftOutCount: 0, truncated: false, detailsCalls: 2 },
        { documentType: 'motions', foundCount: 500, includedCount: 40, leftOutCount: 460, truncated: true, detailsCalls: 50 },
      ],
      failedSources: ['imf', 'scb'],
    });
    expect(renderCollectSummary(report)).toBe([
      '## Newsroom collect',
      '',
      '- Window: 2026-10-05 to 2026-10-05',
      '- Outcome: complete',
      '',
      '| Type | Found | Included | Left out | Truncated |',
      '|---|---:|---:|---:|---|',
      '| propositions | 2 | 2 | 0 | no |',
      '| motions | 500 | 40 | 460 | yes |',
      '',
      '- Failed sources: imf, scb',
      '',
    ].join('\n'));
  });

  it('renders a stop with its reason and no window table rows', () => {
    const text = renderCollectSummary(makeCollectReport({ window: null, outcome: 'failed', types: [], reason: 'invalid-request: invalid date' }));
    expect(text).toContain('- Window: not known');
    expect(text).toContain('- Reason: invalid-request: invalid date');
    expect(text).toContain('- Failed sources: none');
  });

  it('returns the summary from the job', async () => {
    const { summary } = await run(new FakeClients({ rows: oneOfEach() }));
    expect(summary).toContain('| motions | 2 | 2 | 0 | no |');
  });
});
