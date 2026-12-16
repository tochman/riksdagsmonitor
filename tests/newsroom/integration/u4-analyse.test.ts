/**
 * @module tests/newsroom/integration/u4-analyse
 * @description Two whole analyse runs, from a bundle on disk to ready
 * articles (US-0207, US-0208, U4: NFR2.3, NFR2.7, NFR7.2). Real: U1's
 * gateway, guard, journal and run log, U2's readers, the aggregator, the four
 * checks, and U3's translator and check. Only the Claude client is a fake,
 * and it builds its replies from the request. The last test handles an
 * article of the largest size that is allowed.
 */

import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runAnalyseJob } from '../../../scripts/newsroom/analyse/job.js';
import { readArticleOutcomes, type ArticleOutcome } from '../../../scripts/newsroom/analyse/outcome.js';
import { ClaudeGateway } from '../../../scripts/newsroom/claude/gateway.js';
import { CEILING_MICROS } from '../../../scripts/newsroom/claude/limits.js';
import { RUN_LOG_FILE, openRunLog, withRunLog } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { splitFrontMatter } from '../../../scripts/newsroom/translate/front-matter.js';
import { main as checkSwedishArticles } from '../../../scripts/validate-article-translations.js';
import { makeDocuments } from '../analyse/articles.js';
import { writeTestBundle, type TestBundle } from '../analyse/bundles.js';
import { FakeClient, goodArticle, messageOf, systemOf } from '../analyse/fake-claude.js';
import { makeRunDir, readJson, readText, removeRunDir } from '../helpers.js';

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

interface Run {
  outcomes: ArticleOutcome[];
  log: RunLogRecord;
  summary: string;
}

/** Collect's run log, then the analyse job, then the publish job's reading of the log. */
async function runAll(bundle: TestBundle, client: FakeClient): Promise<Run> {
  const clock = new TestClock();
  await withRunLog({ runDir, job: 'collect', clock, runId: 'run-9', mode: bundle.election === undefined ? 'scheduled' : 'election' }, () => {
    writeTestBundle(runDir, bundle);
  });
  const { exitCode, summary } = await runAnalyseJob({
    runDir, clock, runAttempt: 1, repoRoot: runDir, info: () => undefined, createGateway: (parts) => new ClaudeGateway({ ...parts, client, random: () => 0 }),
  });
  expect(exitCode).toBe(0);
  openRunLog({ runDir, job: 'publish', clock, runAttempt: 1 }).close();
  const log = readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
  return { outcomes: readArticleOutcomes(log), log, summary };
}

function expectPublishable(outcome: ArticleOutcome): void {
  expect(outcome.status).toBe('ready');
  const folder = outcome.folder ?? '';
  for (const file of outcome.files ?? []) expect(readText(runDir, `${folder}/${file}`)).not.toBe('');
  expect(checkSwedishArticles([path.join(runDir, folder)], () => undefined)).toBe(0);
}

describe('an ordinary run', () => {
  it('makes two articles, one after a repair and one without the economy specialist', async () => {
    let writerCalls = 0;
    const client = new FakeClient((kind, params) => {
      if (kind === 'specialist' && systemOf(params).includes('# The economy specialist') && messageOf(params).includes('HD03101')) return { text: 'I cannot help.' };
      if (kind !== 'writer') return undefined;
      writerCalls += 1;
      return writerCalls === 2 ? { text: goodArticle(params).replace('## Decisions This Brief Supports', '## Uses') } : undefined;
    });
    const { outcomes, log, summary } = await runAll({
      types: { propositions: { included: makeDocuments(4) }, motions: { included: makeDocuments(3, 3_500) } },
    }, client);

    expect(outcomes.map(({ documentType, gate }) => [documentType, gate.map(({ passed }) => passed)])).toEqual([['propositions', [true]], ['motions', [false, true]]]);
    outcomes.forEach(expectPublishable);
    expect(outcomes[0].specialists).toContainEqual({ roleId: 'economy', status: 'failed', failure: 'invalid-handoff', detail: 'the reply holds no JSON object' });
    expect(outcomes[1].gate[0].failures).toEqual([{ check: 'executive-brief', message: "executive-brief.md: missing 'Decisions' section" }]);

    // Five specialists, a writer, perhaps a repair, a translation and two reviews for each article.
    expect(client.sent.map(({ kind }) => kind)).toHaveLength(9 + 10);
    expect(log.totals?.run.calls).toBe(19);
    for (const { reviews } of outcomes) expect(reviews?.map(({ status }) => status)).toEqual(['reported', 'reported']);
    expect(log.totals?.run.costMicros).toBeLessThan(CEILING_MICROS);
    expect(log.jobs.map(({ name, exit }) => [name, exit])).toEqual([['collect', 'ok'], ['analyse', 'ok'], ['publish', 'ok']]);
    expect(summary).toContain('| motions | `Opposition parties want more money for rail upkeep and nurses` | ready | – | 5 of 5 | 2 |');

    // What was sent to one article never reaches the other.
    const motions = client.sent.filter(({ params }) => JSON.stringify(params).includes('HD03501'));
    for (const { params } of motions) expect(JSON.stringify(params)).not.toContain('HD03101');
  });
});

describe('an election run', () => {
  it('makes one article with the five extra files', async () => {
    const client = new FakeClient();
    const { outcomes } = await runAll({
      types: { motions: { included: makeDocuments(2, 3_700) } },
      election: { formation: makeDocuments(1, 3_900), included: makeDocuments(5) },
    }, client);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toMatchObject({ articleId: '2026-12-15-election-cycle', folder: 'articles/election-cycle' });
    expect(outcomes[0].files).toContain('cycle-trajectory.md');
    expect(outcomes[0].specialists).toHaveLength(6);
    expectPublishable(outcomes[0]);
    expect(JSON.stringify(client.sent)).not.toContain('HD03701');
  });
});

/** A handoff with every field at its limit. */
function largestHandoff(): string {
  const fill = (length: number): string => 'The agency says which lines come first. '.repeat(20).slice(0, length);
  return JSON.stringify({
    summary: fill(800),
    findings: Array.from({ length: 8 }, () => ({
      statement: fill(500), confidence: 'high', evidence: Array.from({ length: 4 }, () => ({ source: 'HD03101', excerpt: fill(300) })),
    })),
    confidence: 'high',
    openQuestions: Array.from({ length: 5 }, () => fill(300)),
  });
}

describe('the largest article (NFR2.3)', () => {
  it('takes U4 and the checks under 5 seconds with six largest handoffs', async () => {
    const client = new FakeClient((kind, params) => {
      if (kind === 'specialist') return { text: largestHandoff() };
      if (kind !== 'writer') return undefined;
      const more = 'The plan in HD03101 asks the agency to say which lines come first, and what each of them would cost the regions.\n\n';
      return { text: goodArticle(params).replace('# Risks\n', () => `# Risks\n\n${more.repeat(200)}`) };
    });
    const started = performance.now();
    const { outcomes } = await runAll({ types: {}, election: { formation: makeDocuments(1, 3_900), included: makeDocuments(29) } }, client);
    const seconds = (performance.now() - started) / 1_000;
    const { body } = splitFrontMatter(readText(runDir, 'articles/election-cycle/article.md'));
    const handoffs = outcomes[0].specialists.map(({ roleId }) => readText(runDir, `handoffs/election-cycle/${roleId}.json`).length);
    expect([outcomes[0].status, outcomes[0].gate[0].failures]).toEqual(['ready', []]);
    expect(handoffs).toHaveLength(6);
    expect(Math.min(...handoffs)).toBeGreaterThan(11_000);
    expect(body.length).toBeGreaterThan(34_000);
    expect(seconds).toBeLessThan(5);
  });
});
