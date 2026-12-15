/**
 * @module tests/newsroom/translate/translator.test
 * @description The two attempts and the one file of a translation (US-0508,
 * U3: BR1.1, BR1.5 to BR1.9, NFR1.1, NFR1.2, NFR4.1, NFR8.1), with a fake
 * gateway and a temporary run folder.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { CallResult, ClaudeRequest } from '../../../scripts/newsroom/claude/gateway.js';
import { OUTCOMES, type Outcome } from '../../../scripts/newsroom/shared/types.js';
import { splitFrontMatter } from '../../../scripts/newsroom/translate/front-matter.js';
import { nodeFileOps, translateArticle, type FileOps } from '../../../scripts/newsroom/translate/translator.js';
import {
  MAX_ENGLISH_CHARS,
  MAX_REPAIR_SWEDISH_TOKENS,
  type EnglishArticle,
} from '../../../scripts/newsroom/translate/types.js';
import { makeCallRecord, makeRunDir, readText, removeRunDir } from '../helpers.js';
import { ENGLISH, SWEDISH, replyFor } from './articles.js';

/** Gives the scripted results one after the other and records the requests. */
class FakeGateway {
  readonly calls: { kind: string; agent: string; articleId: string | undefined; text: string }[] = [];
  private readonly results: CallResult[];

  constructor(...results: CallResult[]) {
    this.results = results;
  }

  callClaude(kind: string, agent: string, articleId: string | undefined, { messages }: ClaudeRequest): Promise<CallResult> {
    const { content } = messages[0];
    this.calls.push({ kind, agent, articleId, text: typeof content === 'string' ? content : '' });
    const result = this.results.shift();
    if (result === undefined) throw new Error('one call too many');
    return Promise.resolve(result);
  }
}

function reply(text: string, outputTokens = 2_000): CallResult {
  const usage = { input_tokens: 5_000, output_tokens: outputTokens };
  return { ok: true, text, reply: { content: [{ type: 'text', text }], stop_reason: 'end_turn', usage }, record: makeCallRecord() };
}

const failure = (outcome: Outcome): CallResult => ({ ok: false, outcome });
const good = reply(replyFor(SWEDISH));
const WRONG_FIGURE = { ...SWEDISH, body: SWEDISH.body.replace('99,5', '95,5') };
const bad = reply(replyFor(WRONG_FIGURE));

const FRONT_MATTER = '---\ndate: 2026-06-13\nlanguage: en\n---\n';
let folder: string;
let article: EnglishArticle;

beforeEach(() => {
  folder = makeRunDir();
  article = { articleId: 'art-1', folder, title: ENGLISH.title, description: ENGLISH.description, markdown: FRONT_MATTER + ENGLISH.body };
});

afterEach(() => {
  removeRunDir(folder);
});

const files = (): string[] => fs.readdirSync(folder).sort();

describe('a passing first attempt', () => {
  it('makes one call for the whole article and writes the Swedish file', async () => {
    fs.writeFileSync(path.join(folder, 'article.md'), article.markdown);
    const gateway = new FakeGateway(good);
    const result = await translateArticle(article, { gateway });
    const file = path.join(folder, 'article.sv.md');
    expect(result).toEqual({ ok: true, attempts: 1, article: { articleId: 'art-1', path: file, attempt: 1 } });
    expect(gateway.calls).toEqual([{ kind: 'translation', agent: 'translator', articleId: 'art-1', text: expect.stringContaining(ENGLISH.body) as string }]);
    expect(gateway.calls[0].text).not.toContain('language: en');
    expect(files()).toEqual(['article.md', 'article.sv.md']);
    const { frontMatter, body } = splitFrontMatter(readText(folder, 'article.sv.md'));
    expect(frontMatter?.split('\n').slice(0, 2)).toEqual(['date: 2026-06-13', 'language: sv']);
    expect(frontMatter).toContain(SWEDISH.title);
    expect(body.trim()).toBe(SWEDISH.body.trim());
  });
});

describe('the original quotations', () => {
  it('are sent with both attempts, and the translation is checked against them', async () => {
    const quoting = { ...SWEDISH, body: `${SWEDISH.body}\n\nHon säger ”ett helt annat citat här”.` };
    const english = { ...article, markdown: `${article.markdown}\n\nShe says "quite another quotation here".`, originals: ['HE1054: Citatet som det står.', 'HE1054: Vi satsar mer än någonsin på järnvägen i hela landet'] };
    const gateway = new FakeGateway(reply(replyFor(quoting)), reply(replyFor(quoting)));
    const result = await translateArticle(english, { gateway });
    expect(result).toMatchObject({ ok: false, reason: 'check-failed', mismatches: [{ check: 'quotations' }] });
    for (const { text } of gateway.calls) expect(text).toContain('HE1054: Citatet som det står.');
  });
});

describe('the second attempt', () => {
  it('gets the English text, the Swedish text and the mismatches after a failed check', async () => {
    const gateway = new FakeGateway(bad, good);
    const result = await translateArticle(article, { gateway });
    expect(result).toMatchObject({ ok: true, attempts: 2, article: { attempt: 2 } });
    const [, repair] = gateway.calls;
    expect(repair).toMatchObject({ kind: 'translation-repair', agent: 'translator', articleId: 'art-1' });
    expect(repair.text).toContain(ENGLISH.body);
    expect(repair.text).toContain(WRONG_FIGURE.body.trimEnd());
    expect(repair.text).toContain('figures: missing 99.5\nfigures: extra 95,5');
    expect(files()).toEqual(['article.sv.md']);
  });

  it('leaves out the Swedish text when the first reply was over 19,000 tokens', async () => {
    for (const [tokens, sent] of [[MAX_REPAIR_SWEDISH_TOKENS, true], [MAX_REPAIR_SWEDISH_TOKENS + 1, false]] as const) {
      const gateway = new FakeGateway(reply(replyFor(WRONG_FIGURE), tokens), good);
      await translateArticle(article, { gateway });
      expect(gateway.calls[1].text.includes(SWEDISH.description)).toBe(sent);
      expect(gateway.calls[1].text).toContain('figures: missing 99.5');
    }
  });

  it('gets the English text only when no Swedish text could be read', async () => {
    const gateway = new FakeGateway(reply('Jag kan inte.'), good);
    expect(await translateArticle(article, { gateway })).toMatchObject({ ok: true, attempts: 2 });
    expect(gateway.calls[1].text).toBe(gateway.calls[0].text);
  });

  it('fails with its own mismatches, and leaves no file', async () => {
    const result = await translateArticle(article, { gateway: new FakeGateway(reply('x'), bad) });
    expect(result).toEqual({
      ok: false,
      reason: 'check-failed',
      attempts: 2,
      mismatches: [
        { check: 'figures', kind: 'missing', detail: '99.5' },
        { check: 'figures', kind: 'extra', detail: '95,5' },
      ],
      leftOut: 0,
    });
    const unread = await translateArticle(article, { gateway: new FakeGateway(bad, reply('x')) });
    expect(unread).toMatchObject({ reason: 'check-failed', mismatches: [{ check: 'format' }], leftOut: 0 });
    expect(files()).toEqual([]);
  });
});

describe('a failed call, for every outcome of U1', () => {
  const failures = OUTCOMES.filter((outcome) => outcome !== 'ok');
  const FINAL: readonly Outcome[] = ['refused-by-budget', 'monthly-limit', 'out-of-time'];

  it.each(failures)('%s in the first attempt', async (outcome) => {
    const gateway = new FakeGateway(failure(outcome), good);
    const result = await translateArticle(article, { gateway });
    if (FINAL.includes(outcome)) {
      expect(result).toEqual({ ok: false, reason: 'call-failed', attempts: 1, callOutcome: outcome });
      expect(gateway.calls).toHaveLength(1);
      expect(files()).toEqual([]);
    } else {
      expect(result).toMatchObject({ ok: true, attempts: 2 });
      expect(gateway.calls.map((call) => call.kind)).toEqual(['translation', 'translation-repair']);
      expect(gateway.calls[1].text).toBe(gateway.calls[0].text);
    }
  });

  it.each(failures)('%s in the second attempt', async (outcome) => {
    const gateway = new FakeGateway(bad, failure(outcome));
    expect(await translateArticle(article, { gateway })).toEqual({ ok: false, reason: 'call-failed', attempts: 2, callOutcome: outcome });
    expect(gateway.calls).toHaveLength(2);
    expect(files()).toEqual([]);
  });
});

describe('the length limit', () => {
  it('makes no call for 36,001 characters, front matter not counted', async () => {
    const markdown = (length: number): string => FRONT_MATTER + 'x'.repeat(length);
    const gateway = new FakeGateway(failure('out-of-time'));
    expect(await translateArticle({ ...article, markdown: markdown(MAX_ENGLISH_CHARS + 1) }, { gateway })).toEqual({ ok: false, reason: 'too-long', attempts: 0 });
    expect(gateway.calls).toHaveLength(0);
    await translateArticle({ ...article, markdown: markdown(MAX_ENGLISH_CHARS) }, { gateway });
    expect(gateway.calls).toHaveLength(1);
  });
});

describe('files', () => {
  it('removes an old translation and an old temporary file first', async () => {
    for (const name of ['article.sv.md', 'article.sv.md.tmp', 'other.md']) fs.writeFileSync(path.join(folder, name), 'old');
    await translateArticle({ ...article, markdown: 'x'.repeat(MAX_ENGLISH_CHARS + 1) }, { gateway: new FakeGateway() });
    expect(files()).toEqual(['other.md']);
  });

  it.each(['writeFileSync', 'renameSync'] as const)('throws when %s fails, and leaves no file', async (operation) => {
    const ops: FileOps = {
      ...nodeFileOps,
      [operation]: (file: string) => {
        if (operation === 'writeFileSync') fs.writeFileSync(file, 'half');
        throw new Error('disk full');
      },
    };
    await expect(translateArticle(article, { gateway: new FakeGateway(good), ops })).rejects.toThrow('disk full');
    expect(files()).toEqual([]);
  });

  it('throws the first error when the clean-up fails too', async () => {
    let written = false;
    const ops: FileOps = {
      removeSync: () => {
        if (written) throw new Error('no permission');
      },
      writeFileSync: () => {
        written = true;
        throw new Error('disk full');
      },
      renameSync: () => undefined,
    };
    await expect(translateArticle(article, { gateway: new FakeGateway(good), ops })).rejects.toThrow('disk full');
  });
});
