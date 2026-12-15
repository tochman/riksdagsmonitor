/**
 * @module tests/newsroom/publish/finished-run
 * @description A run folder as analyse leaves it, with real articles in both
 * languages: collect's part is written by hand, and the real analyse job runs
 * on it with a Claude that answers from memory.
 */

import fs from 'node:fs';
import path from 'node:path';

import { runAnalyseJob, type GatewayFactory } from '../../../scripts/newsroom/analyse/job.js';
import type { ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import { DOCUMENT_TYPES } from '../../../scripts/newsroom/bundle/types.js';
import { ClaudeGateway } from '../../../scripts/newsroom/claude/gateway.js';
import { withRunLog } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import { makeDocuments } from '../analyse/articles.js';
import { RUN_DATE, writeTestBundle, type TestBundle } from '../analyse/bundles.js';
import { FakeClient } from '../analyse/fake-claude.js';
import { makeCollectReport, makeWindow } from '../bundle/builders.js';

/** What differs between finished runs. */
export interface FinishedRun {
  types?: readonly Exclude<ArticleType, 'election-cycle'>[];
  election?: boolean;
  /** A number, as GitHub gives it. */
  runId?: string;
  client?: FakeClient;
}

const WINDOW = { start: '2026-12-14', end: '2026-12-14', basisDate: RUN_DATE };

/** Fills a run folder with the ready articles of some types. */
export async function finishRun(runDir: string, { types = ['motions'], election = false, runId = '1234567', client = new FakeClient() }: FinishedRun = {}): Promise<void> {
  const clock = new TestClock();
  const sets = Object.fromEntries(types.map((type, index) => [type, { included: makeDocuments(3, 3_101 + 100 * index) }]));
  const bundle: TestBundle = { types: sets, ...(election ? { election: { formation: makeDocuments(1, 3_900), included: makeDocuments(4) } } : {}) };
  await withRunLog({ runDir, job: 'collect', clock, runId, mode: election ? 'election' : 'manual' }, (log) => {
    log.setFields({
      sourcesFrom: 'live',
      collect: makeCollectReport({
        window: makeWindow(WINDOW),
        electionMode: election,
        types: DOCUMENT_TYPES.map((documentType) => {
          const count = sets[documentType]?.included.length ?? 0;
          return { documentType, foundCount: count, includedCount: count, leftOutCount: 0, truncated: false, detailsCalls: count };
        }),
      }),
    });
    writeTestBundle(runDir, bundle);
  });
  const createGateway: GatewayFactory = Object.assign(
    (parts: Parameters<GatewayFactory>[0]) => new ClaudeGateway({ ...parts, client, random: () => 0 }),
    { origin: 'live' as const },
  );
  const { exitCode } = await runAnalyseJob({ runDir, clock, runAttempt: 1, repoRoot: runDir, info: () => undefined, createGateway });
  if (exitCode !== 0) throw new Error('the analyse job failed');
}

/** Copies a finished article into a site folder, as the publish job does. */
export function placeArticle(runDir: string, root: string, type: ArticleType, date = RUN_DATE): string {
  const target = path.join(root, 'analysis/daily', date, type);
  fs.cpSync(path.join(runDir, 'articles', type), target, { recursive: true });
  return target;
}
