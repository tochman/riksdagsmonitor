/**
 * @module tests/newsroom/integration/u3-translate
 * @description One translation through U1's real gateway, budget guard,
 * journal and run log, with a fake Claude client (US-0508, U3: FR6.1, FR6.3,
 * FR6.5). The first reply has a wrong figure and the second is right. The
 * Swedish file is written, both calls are logged and paid for under the label
 * `translator`, and the command passes on the folder.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { BudgetGuard } from '../../../scripts/newsroom/budget/budget-guard.js';
import {
  ClaudeGateway,
  type ClaudeClient,
  type ClaudeReply,
  type CountParams,
  type SendParams,
} from '../../../scripts/newsroom/claude/gateway.js';
import { loadPriceTable } from '../../../scripts/newsroom/claude/prices.js';
import { openJournal } from '../../../scripts/newsroom/run-log/journal.js';
import { RUN_LOG_FILE, openRunLog, withRunLog } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { translateArticle } from '../../../scripts/newsroom/translate/translator.js';
import { main } from '../../../scripts/validate-article-translations.js';
import { makeRunDir, readJson, readText, removeRunDir } from '../helpers.js';
import { ENGLISH, SWEDISH, replyFor } from '../translate/articles.js';

/** Answers with the scripted texts, and counts 3 characters as one token. */
class ScriptedClient implements ClaudeClient {
  readonly sent: SendParams[] = [];
  private readonly texts: string[];

  constructor(...texts: string[]) {
    this.texts = texts;
  }

  countTokens(params: CountParams): Promise<{ input_tokens: number }> {
    return Promise.resolve({ input_tokens: Math.ceil(JSON.stringify(params).length / 3) });
  }

  stream(params: SendParams): { finalMessage(): Promise<ClaudeReply> } {
    this.sent.push(params);
    const text = this.texts.shift() ?? '';
    return {
      finalMessage: () => Promise.resolve({
        content: [{ type: 'text', text }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 1_000, output_tokens: 1_500, cache_creation_input_tokens: 3_000, cache_read_input_tokens: 0 },
      }),
    };
  }
}

let runDir: string;

beforeEach(() => {
  runDir = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
});

describe('U3 over U1', () => {
  it('repairs a wrong figure in the second attempt, and logs both calls', async () => {
    const clock = new TestClock();
    const folder = path.join(runDir, 'articles', 'art-1');
    fs.mkdirSync(folder, { recursive: true });
    const markdown = `---\ndate: 2026-06-13\nlanguage: en\n---\n\n${ENGLISH.body}`;
    fs.writeFileSync(path.join(folder, 'article.md'), markdown);

    await withRunLog({ runDir, job: 'collect', clock, runId: 'run-9', mode: 'scheduled' }, () => undefined);
    const analyse = openRunLog({ runDir, job: 'analyse', clock, runAttempt: 1 });
    const journal = openJournal(runDir);
    const guard = new BudgetGuard({ prices: loadPriceTable(), journal, clock, deadline: analyse.deadline });
    const client = new ScriptedClient(
      replyFor({ ...SWEDISH, body: SWEDISH.body.replace('1 500 miljoner', '1 500 miljarder') }),
      replyFor(SWEDISH),
    );
    const gateway = new ClaudeGateway({ client, guard, clock, random: () => 0, stopReason: () => analyse.stopReason });

    const result = await translateArticle({ articleId: 'art-1', folder, title: ENGLISH.title, description: ENGLISH.description, markdown }, { gateway });
    journal.close();
    analyse.close();
    openRunLog({ runDir, job: 'publish', clock, runAttempt: 1 }).close();

    const file = path.join(folder, 'article.sv.md');
    expect(result).toEqual({ ok: true, attempts: 2, article: { articleId: 'art-1', path: file, attempt: 2 } });
    expect(fs.readdirSync(folder).sort()).toEqual(['article.md', 'article.sv.md']);
    expect(readText(folder, 'article.sv.md')).toContain(SWEDISH.body.trimEnd());

    expect(client.sent).toHaveLength(2);
    expect(client.sent[1].system).toEqual(client.sent[0].system);
    expect(client.sent[1].messages[0].content).toContain('figures: missing 1.5 billion\nfigures: extra 1 500 miljarder');

    const { callRecords, totals } = readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
    expect(callRecords.map(({ agent, kind, articleId, outcome }) => ({ agent, kind, articleId, outcome }))).toEqual([
      { agent: 'translator', kind: 'translation', articleId: 'art-1', outcome: 'ok' },
      { agent: 'translator', kind: 'translation-repair', articleId: 'art-1', outcome: 'ok' },
    ]);
    expect(totals?.byAgent.translator.calls).toBe(2);
    expect(totals?.run.costMicros).toBe(guard.spentMicros);

    const lines: string[] = [];
    expect(main([folder], (line) => lines.push(line))).toBe(0);
    expect(lines[0]).toBe(`OK ${folder}`);
  });
});
