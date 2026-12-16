/**
 * @module tests/newsroom/analyse/job
 * @description The analyse job over U1's real gateway, guard, journal and run
 * log, with a fake client and clock (US-0207, U4: BR4.3 to BR4.8, NFR1.3,
 * NFR2.1, NFR3.2, NFR3.4, NFR3.6, NFR4.5, NFR8.3, NFR8.4).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from '../../../scripts/newsroom/analyse.js';
import { nodeFileOps, type FileOps } from '../../../scripts/newsroom/analyse/files.js';
import { runAnalyseJob, type AnalyseJobResult } from '../../../scripts/newsroom/analyse/job.js';
import { readArticleOutcomes, type ArticleOutcome } from '../../../scripts/newsroom/analyse/outcome.js';
import type { DocumentType } from '../../../scripts/newsroom/bundle/types.js';
import { ClaudeCallError, ClaudeGateway } from '../../../scripts/newsroom/claude/gateway.js';
import { CEILING_MICROS } from '../../../scripts/newsroom/claude/limits.js';
import { RUN_LOG_FILE } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeCallRecord, makeRunDir, makeRunLog, readJson, removeRunDir, writeJson } from '../helpers.js';
import { makeDocuments } from './articles.js';
import { leftOut, writeTestBundle } from './bundles.js';
import { FakeClient } from './fake-claude.js';
import { RoleGuideError } from '../../../scripts/newsroom/analyse/roles.js';
import { readReviewGuides } from '../../../scripts/newsroom/review/guides.js';
import { loadBannedPhrases } from '../../../scripts/validators/article/index.js';

// The real list, except where a test puts another in its place.
vi.mock('../../../scripts/validators/article/index.js', async (original) => {
  const real = await original<typeof import('../../../scripts/validators/article/index.js')>();
  return { ...real, loadBannedPhrases: vi.fn(real.loadBannedPhrases) };
});

vi.mock('../../../scripts/newsroom/review/guides.js', async (original) => {
  const real = await original<typeof import('../../../scripts/newsroom/review/guides.js')>();
  return { ...real, readReviewGuides: vi.fn(real.readReviewGuides) };
});

const MINUTE = 60_000;

let runDir: string;
let clock: TestClock;
let lines: string[];

beforeEach(() => {
  runDir = makeRunDir();
  clock = new TestClock();
  lines = [];
});

afterEach(() => {
  removeRunDir(runDir);
});

/** A bundle where the first type has most documents, and a run log from collect. */
function prepare(types: readonly DocumentType[], log: Partial<RunLogRecord> = {}): void {
  writeTestBundle(runDir, {
    types: Object.fromEntries(types.map((type, index) => [type, { included: makeDocuments(3, 3_100 + index * 100), leftOut: leftOut(10 - index) }])),
  });
  writeJson(runDir, RUN_LOG_FILE, makeRunLog(log));
}

async function run(client: FakeClient, options: { runAttempt?: number; ops?: FileOps } = {}): Promise<AnalyseJobResult & { log: RunLogRecord; outcomes: ArticleOutcome[] }> {
  const result = await runAnalyseJob({
    runDir,
    clock,
    runAttempt: options.runAttempt ?? 1,
    repoRoot: runDir,
    ops: options.ops,
    info: (line) => lines.push(line),
    createGateway: (deps) => new ClaudeGateway({ ...deps, client }),
  });
  const log = readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
  return { ...result, log, outcomes: readArticleOutcomes(log) };
}

/** Which article a request belongs to, by its document ids. */
const isAbout = (params: unknown, first: number): boolean => JSON.stringify(params).includes(`HD0${first + 1}`);
const endsOf = (outcomes: readonly ArticleOutcome[]): string[] => outcomes.map(({ documentType, status, reason }) => `${documentType} ${status}${reason === undefined ? '' : ` ${reason}`}`);

describe('articles one after another', () => {
  it('records every article, and goes on after one that failed', async () => {
    prepare(['propositions', 'motions', 'interpellations']);
    const client = new FakeClient((kind, params) => (kind === 'writer' && isAbout(params, 3_200) ? { text: 'no files' } : undefined));
    const { exitCode, log, outcomes } = await run(client);
    expect(exitCode).toBe(0);
    expect(endsOf(outcomes)).toEqual(['propositions ready', 'motions dropped gate-failed', 'interpellations ready']);
    expect(log).toMatchObject({ stopReason: 'none', jobs: [{ name: 'analyse', exit: 'ok' }] });
    expect(new Set(log.callRecords.map(({ articleId }) => articleId))).toEqual(new Set(outcomes.map(({ articleId }) => articleId)));
    expect(Object.keys(log.totals?.byAgent ?? {}).sort()).toEqual([
      'cold-reader', 'documents', 'economy', 'outlook-risks', 'source-reviewer', 'stakeholders', 'translator', 'votes-coalitions', 'writer',
    ]);
    expect(log.totals?.byAgent['cold-reader']).toMatchObject({ calls: 2 });
    expect(lines[0]).toBe('newsroom analyse: propositions started (13 documents)');
    expect(lines[1]).toMatch(/^newsroom analyse: propositions ready \((?:\d,)?\d{3} words, 0 s\)$/);
    expect(lines[3]).toBe('newsroom analyse: motions dropped, gate-failed (0 s)');
  });

  it('skips a type where nothing can be read, without a call', async () => {
    writeTestBundle(runDir, { types: { motions: { leftOut: leftOut(2) } } });
    writeJson(runDir, RUN_LOG_FILE, makeRunLog());
    const client = new FakeClient();
    const { exitCode, outcomes, log } = await run(client);
    expect(exitCode).toBe(0);
    expect(endsOf(outcomes)).toEqual(['motions skipped nothing-to-read']);
    expect(lines).toEqual(['newsroom analyse: motions skipped, nothing-to-read']);
    expect(client.sent).toHaveLength(0);
    expect(log.stopReason).toBe('none');
  });
});

describe('the budget (BR4.3)', () => {
  it('skips the second article and all later ones when the second does not fit', async () => {
    prepare(['propositions', 'motions', 'interpellations']);
    const client = new FakeClient((kind) => (kind === 'writer' ? { usage: { output_tokens: 90_000 } } : undefined));
    const { outcomes, log } = await run(client);
    expect(endsOf(outcomes)).toEqual(['propositions ready', 'motions skipped cost', 'interpellations skipped cost']);
    expect(log.stopReason).toBe('none');
  });

  it('sets a stop reason when not even the first fits', async () => {
    prepare(['propositions', 'motions'], { callRecords: [makeCallRecord({ costMicros: 2_000_000 })] });
    const client = new FakeClient();
    const { exitCode, outcomes, log } = await run(client);
    expect(exitCode).toBe(0);
    expect(endsOf(outcomes)).toEqual(['propositions skipped cost', 'motions skipped cost']);
    expect(log.stopReason).toBe('budget-too-small');
    expect(client.sent).toHaveLength(0);
  });

  it('drops an article whose repair no longer fits, and stays under the ceiling', async () => {
    prepare(['propositions'], { callRecords: [makeCallRecord({ costMicros: 1_200_000 })] });
    const client = new FakeClient((kind) => (kind === 'writer' ? { text: 'no files', usage: { output_tokens: 130_000 } } : undefined));
    const { outcomes, log } = await run(client);
    expect(outcomes).toMatchObject([{ status: 'dropped', reason: 'writer-failed', detail: 'refused-by-budget' }]);
    expect(log.totals?.run.costMicros).toBeLessThanOrEqual(CEILING_MICROS);
  });
});

describe('a stop in the second article (BR4.5)', () => {
  it('keeps the first when the monthly limit is reached', async () => {
    prepare(['propositions', 'motions', 'interpellations']);
    const client = new FakeClient((kind, params) => {
      if (kind === 'writer' && isAbout(params, 3_200)) throw new ClaudeCallError({ status: 402, errorType: 'billing_error' });
      return undefined;
    });
    const { exitCode, outcomes, log } = await run(client);
    expect(exitCode).toBe(0);
    expect(endsOf(outcomes)).toEqual(['propositions ready', 'motions dropped writer-failed', 'interpellations skipped monthly-limit']);
    expect(outcomes[1].detail).toBe('monthly-limit');
    expect(log.stopReason).toBe('monthly-limit');
  });

  it('keeps the first when the time is up', async () => {
    prepare(['propositions', 'motions', 'interpellations']);
    const client = new FakeClient((kind, params) => {
      // The call that is running ends well; the next one can no longer end in time.
      if (kind === 'writer' && isAbout(params, 3_200)) clock.setNow(Date.parse('2026-12-14T06:00:00.000Z') + 50 * MINUTE);
      return undefined;
    });
    const { outcomes, log } = await run(client);
    expect(endsOf(outcomes)).toEqual(['propositions ready', 'motions dropped translation-failed', 'interpellations skipped time-limit']);
    expect(outcomes[1].detail).toBe('out-of-time');
    expect(log.stopReason).toBe('time-limit');
  });
});

describe('a stop before analyse', () => {
  it('ends well with no article when collect found nothing', async () => {
    writeJson(runDir, RUN_LOG_FILE, makeRunLog({ stopReason: 'no-new-documents' }));
    const { exitCode, outcomes } = await run(new FakeClient());
    expect(exitCode).toBe(0);
    expect(outcomes).toEqual([]);
    expect(lines).toEqual(['newsroom analyse: no article, no-new-documents']);
  });

  it('refuses a second run attempt, without a call or a file', async () => {
    prepare(['propositions']);
    const client = new FakeClient();
    const { exitCode, log } = await run(client, { runAttempt: 2 });
    expect(exitCode).toBe(0);
    expect(log.stopReason).toBe('rerun-refused');
    expect(client.sent).toHaveLength(0);
    expect(fs.existsSync(path.join(runDir, 'articles'))).toBe(false);
  });
});

describe('errors that end the job (BR4.8)', () => {
  it('fails on a bad bundle before any call', async () => {
    prepare(['propositions']);
    writeJson(runDir, 'propositions/documents.json', { changed: true });
    const client = new FakeClient();
    const { exitCode, log } = await run(client);
    expect(exitCode).toBe(1);
    expect(client.sent).toHaveLength(0);
    expect(log.jobs).toMatchObject([{ exit: 'error', errorType: 'BundleReadError' }]);
  });

  it('fails on a reviewer\'s guide that cannot be read, before any call', async () => {
    prepare(['propositions']);
    vi.mocked(readReviewGuides).mockImplementationOnce(() => { throw new RoleGuideError('role guide cold-reader.md is empty'); });
    const client = new FakeClient();
    const { exitCode, log } = await run(client);
    expect(exitCode).toBe(1);
    expect(client.sent).toHaveLength(0);
    expect(log.jobs).toMatchObject([{ exit: 'error', errorType: 'RoleGuideError' }]);
  });

  it('fails before any call when the phrases make the writer\'s instructions too long', async () => {
    prepare(['propositions']);
    vi.mocked(loadBannedPhrases).mockReturnValueOnce(Array.from({ length: 300 }, (_value, index) => `a banned phrase ${index}`));
    const client = new FakeClient();
    const { exitCode, log } = await run(client);
    expect(exitCode).toBe(1);
    expect(client.sent).toHaveLength(0);
    expect(log.jobs).toMatchObject([{ exit: 'error' }]);
  });

  it('keeps the articles so far when a file cannot be written', async () => {
    prepare(['propositions', 'motions']);
    const ops: FileOps = {
      ...nodeFileOps,
      writeFileSync: (file, data) => {
        if (String(file).includes('handoffs/motions')) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC', syscall: 'write' });
        fs.writeFileSync(file, data);
      },
    };
    const { exitCode, outcomes, summary, log } = await run(new FakeClient(), { ops });
    expect(exitCode).toBe(1);
    expect(endsOf(outcomes)).toEqual(['propositions ready']);
    expect(log.jobs).toMatchObject([{ exit: 'error' }]);
    expect(summary).toContain('The job ended with an error');
    expect(summary).toContain('propositions');
    expect(lines.at(-1)).toBe('newsroom analyse: failed, Error');
  });

  it('fails when collect left no run log', async () => {
    const result = await runAnalyseJob({ runDir, clock, info: () => undefined, createGateway: () => { throw new Error('not reached'); } });
    expect(result.exitCode).toBe(1);
  });
});

describe('the entry point', () => {
  it('refuses to start without a run folder', async () => {
    await expect(main({})).rejects.toThrow('NEWSROOM_RUN_DIR');
    await expect(main({ NEWSROOM_RUN_DIR: '' })).rejects.toThrow('NEWSROOM_RUN_DIR');
  });

  it.each(['x', '0', '1.5'])('refuses the run attempt %s, which could be a second one', async (attempt) => {
    await expect(main({ NEWSROOM_RUN_DIR: runDir, GITHUB_RUN_ATTEMPT: attempt })).rejects.toThrow('GITHUB_RUN_ATTEMPT');
  });

  it('appends the summary and returns the exit code, also after an error', async () => {
    const summaryFile = path.join(runDir, 'summary.md');
    writeJson(runDir, RUN_LOG_FILE, makeRunLog({ stopReason: 'no-new-documents' }));
    expect(await main({ NEWSROOM_RUN_DIR: runDir, GITHUB_RUN_ATTEMPT: '1', GITHUB_STEP_SUMMARY: summaryFile })).toBe(0);
    expect(fs.readFileSync(summaryFile, 'utf8')).toContain('no-new-documents');
    fs.writeFileSync(path.join(runDir, RUN_LOG_FILE), 'broken');
    expect(await main({ NEWSROOM_RUN_DIR: runDir, GITHUB_STEP_SUMMARY: summaryFile })).toBe(1);
    expect(fs.readFileSync(summaryFile, 'utf8')).toContain('The job ended with an error');
  });
});
