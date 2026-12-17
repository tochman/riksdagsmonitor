/**
 * @module tests/newsroom/integration/u1-three-jobs
 * @description U1 across the three newsroom jobs with one run folder and a
 * fake Claude client (U1 FR10.1, BR3.1, BR3.2, NFR1.2). Collect creates the
 * run log; analyse makes one call that settles and is then killed between
 * admitting a second call and its reply; publish folds the journal in and
 * books the killed call at its whole reservation. The final run log holds
 * every job's part and the spend stays at or under $5.00.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { BudgetGuard } from '../../../scripts/newsroom/budget/budget-guard.js';
import {
  type CallOptions,
  type ClaudeClient,
  type ClaudeReply,
  type CountParams,
  type SendParams,
  ClaudeGateway,
} from '../../../scripts/newsroom/claude/gateway.js';
import { loadPriceTable } from '../../../scripts/newsroom/claude/prices.js';
import { openJournal, readJournal } from '../../../scripts/newsroom/run-log/journal.js';
import { RUN_LOG_FILE, openRunLog, withRunLog } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { makeRunDir, readJson, removeRunDir } from '../helpers.js';

/** Answers every call, except that the stream hangs once `hang` is set. */
class ScriptedClient implements ClaudeClient {
  hang = false;
  readonly sent: SendParams[] = [];

  countTokens(_params: CountParams, _options: CallOptions): Promise<{ input_tokens: number }> {
    return Promise.resolve({ input_tokens: 20_000 });
  }

  stream(params: SendParams, _options: CallOptions): { finalMessage(): Promise<ClaudeReply> } {
    this.sent.push(params);
    if (this.hang) return { finalMessage: () => new Promise<ClaudeReply>(() => undefined) };
    return {
      finalMessage: () => Promise.resolve({
        content: [{ type: 'text', text: 'analys' }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 20_000, output_tokens: 3_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      }),
    };
  }
}

let runDir: string;
let clock: TestClock;

beforeEach(() => {
  runDir = makeRunDir();
  clock = new TestClock();
});

afterEach(() => {
  removeRunDir(runDir);
});

describe('U1 across collect, analyse and publish', () => {
  it('keeps a killed job\'s reservation booked and every job\'s part in the final run log', async () => {
    const prices = loadPriceTable();

    // Collect creates the log and writes its own fields; it makes no AI call.
    await withRunLog({ runDir, job: 'collect', clock, runId: 'run-7', mode: 'election' }, (log) => {
      log.setFields({ window: { start: '2026-12-13T06:00:00Z', end: '2026-12-14T06:00:00Z' }, documentCounts: { motion: 4 } });
    });

    // Analyse: one specialist call settles, then the writer call is admitted and the job is killed.
    clock.setNow(clock.now() + 60_000);
    const analyse = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 1 });
    const journal = openJournal(runDir);
    const guard = new BudgetGuard({ prices, journal, clock, deadline: analyse.deadline, priorRecords: analyse.record.callRecords });
    const client = new ScriptedClient();
    const gateway = new ClaudeGateway({ client, guard, clock, random: () => 0, stopReason: () => analyse.stopReason });

    expect(guard.articleFits(6)).toBe(true);
    const specialist = await gateway.callClaude('specialist', 'specialist:documents', 'art-1', { messages: [{ role: 'user', content: 'bundle' }] });
    expect(specialist.ok).toBe(true);

    client.hang = true;
    void gateway.callClaude('writer', 'writer', 'art-1', { messages: [{ role: 'user', content: 'draft' }] });
    await clock.advance(1_000);
    expect(readJournal(runDir).lines.map((line) => line.type)).toEqual(['reserved', 'settled', 'reserved']);
    const writerReservation = guard.reservedMicros;
    expect(writerReservation).toBeGreaterThan(0);
    // The runner dies here: analyse never closes its run log; its journal is uploaded with if: always().
    journal.close();

    // Publish reads collect's log, folds the journal in once and rebuilds the budget.
    clock.setNow(clock.now() + 5 * 60_000);
    const publish = openRunLog({ runDir, job: 'publish', clock, runAttempt: 1 });
    const rebuilt = new BudgetGuard({ prices, journal: { append: () => undefined }, clock, deadline: publish.deadline, priorRecords: publish.record.callRecords });
    publish.close();

    const final = readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
    expect(final.window).toEqual({ start: '2026-12-13T06:00:00Z', end: '2026-12-14T06:00:00Z' });
    expect(final.documentCounts).toEqual({ motion: 4 });
    expect(final.mode).toBe('election');
    expect(final.jobs.map((job) => [job.name, job.exit])).toEqual([['collect', 'ok'], ['publish', 'ok']]);
    expect(final.callRecords.map((record) => [record.agent, record.outcome, record.errorType ?? null])).toEqual([
      ['specialist:documents', 'ok', null],
      ['writer', 'timeout', 'job-ended'],
    ]);
    const killed = final.callRecords[1];
    expect(killed.costMicros).toBe(writerReservation);
    expect(rebuilt.spentMicros).toBe(final.callRecords.reduce((sum, record) => sum + record.costMicros, 0));
    expect(final.totals?.run.costMicros).toBe(rebuilt.spentMicros);
    expect(rebuilt.spentMicros).toBeLessThanOrEqual(5_000_000);
    expect(final.totals?.byAgent.writer.costMicros).toBe(writerReservation);
  });

  it('refuses every AI call when analyse is re-run (BR3.6)', async () => {
    await withRunLog({ runDir, job: 'collect', clock, runId: 'run-8', mode: 'scheduled' }, () => undefined);
    const analyse = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 2 });
    const journal = openJournal(runDir);
    const guard = new BudgetGuard({ prices: loadPriceTable(), journal, clock, deadline: analyse.deadline });
    const client = new ScriptedClient();
    const gateway = new ClaudeGateway({ client, guard, clock, stopReason: () => analyse.stopReason });

    const result = await gateway.callClaude('specialist', 'specialist:votes', 'art-1', { messages: [{ role: 'user', content: 'x' }] });
    journal.close();
    analyse.close();
    expect(result).toMatchObject({ ok: false, errorType: 'stop-reason:rerun-refused' });
    expect(client.sent).toEqual([]);
    expect((readJson(runDir, RUN_LOG_FILE) as RunLogRecord).stopReason).toBe('rerun-refused');
  });
});
