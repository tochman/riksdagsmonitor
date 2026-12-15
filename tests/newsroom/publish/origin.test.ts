/**
 * @module tests/newsroom/publish/origin
 * @description Collect and analyse write down whether they used the real
 * outside services, before anything else can end the job (US-0207, U5: BR1.5,
 * NFR6.2). Publish never publishes the output of a stand-in.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runAnalyseJob, type GatewayFactory } from '../../../scripts/newsroom/analyse/job.js';
import { createGateway } from '../../../scripts/newsroom/claude/client.js';
import { createCollectClients } from '../../../scripts/newsroom/collect/clients.js';
import { runCollectJob } from '../../../scripts/newsroom/collect/collector.js';
import { RUN_LOG_FILE } from '../../../scripts/newsroom/run-log/run-log.js';
import { originOf } from '../../../scripts/newsroom/shared/origin.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { FakeClients, makeRows, type FakeOptions } from '../collect/fake-clients.js';
import { makeRunDir, makeRunLog, readJson, removeRunDir, writeJson } from '../helpers.js';

const readLog = (): RunLogRecord => readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
const noGateway = (): never => { throw new Error('not reached'); };

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

async function collect(options: FakeOptions, change: { origin?: string; env?: Record<string, string> } = {}): Promise<number> {
  const clock = new TestClock(Date.parse('2026-10-06T04:00:00.000Z'));
  const { env = { NEWSROOM_TRIGGER: 'scheduled' }, ...origin } = change;
  return (await clock.run(runCollectJob({ runDir, runId: 'run-1', env, clock, clients: new FakeClients(options), ...origin }))).exitCode;
}

describe('the factories', () => {
  it('of the real services carry the mark', () => {
    expect(createCollectClients.origin).toBe('live');
    expect(createGateway.origin).toBe('live');
  });

  it.each([undefined, '', 'real', 'LIVE'])('with the mark %j count as a stand-in', (value) => {
    expect(originOf(value)).toBe('stand-in');
  });
});

describe('collect', () => {
  it('writes live for the real services, and stand-in without a mark', async () => {
    const rows = { prop: makeRows('prop', 1) };
    await collect({ rows }, { origin: 'live' });
    expect(readLog().sourcesFrom).toBe('live');
    removeRunDir(runDir);
    runDir = makeRunDir();
    await collect({ rows });
    expect(readLog().sourcesFrom).toBe('stand-in');
  });

  it('writes the mark also when it stops early or fails', async () => {
    expect(await collect({ wake: { ok: false, tries: 3 } }, { origin: 'live' })).toBe(0);
    expect(readLog()).toMatchObject({ sourcesFrom: 'live', stopReason: 'mcp-unavailable' });
    expect(await collect({}, { origin: 'live', env: { NEWSROOM_TRIGGER: 'manual', NEWSROOM_DATE: 'x' } })).toBe(1);
    expect(readLog().sourcesFrom).toBe('live');
  });
});

describe('analyse', () => {
  async function analyse(gateway: GatewayFactory): Promise<RunLogRecord> {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog({ stopReason: 'no-new-documents' }));
    await runAnalyseJob({ runDir, clock: new TestClock(), info: () => undefined, createGateway: gateway });
    return readLog();
  }

  it('writes the mark of its gateway, before it looks at the stop reason', async () => {
    expect((await analyse(Object.assign(() => noGateway(), { origin: 'live' as const }))).claudeFrom).toBe('live');
    expect((await analyse(noGateway)).claudeFrom).toBe('stand-in');
  });

  it('writes the mark also when the bundle cannot be read', async () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog());
    const { exitCode } = await runAnalyseJob({ runDir, clock: new TestClock(), info: () => undefined, createGateway: noGateway });
    expect([exitCode, readLog().claudeFrom]).toEqual([1, 'stand-in']);
  });
});
