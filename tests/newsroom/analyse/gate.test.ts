/**
 * @module tests/newsroom/analyse/gate
 * @description Assembling a reply and checking it with the four existing
 * checks (US-0207, U4: BR3.1, BR3.3 to BR3.6). The aggregator and the checks
 * are the real ones.
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkAttempt, type GateDeps, type GateInput, type CheckedAttempt } from '../../../scripts/newsroom/analyse/gate.js';
import type { ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import { articleParts } from '../../../scripts/newsroom/analyse/parts.js';
import { givenReferences } from '../../../scripts/newsroom/analyse/references.js';
import { splitFrontMatter } from '../../../scripts/newsroom/translate/front-matter.js';
import { aggregateAnalysis } from '../../../scripts/render-lib/aggregator/index.js';
import { makeRunDir, readText, removeRunDir } from '../helpers.js';
import { goodFiles, makeDocuments, replyWith, subjectOf, withFile } from './articles.js';

const DOCUMENTS = makeDocuments(6);
const ORDINARY = goodFiles(subjectOf('propositions', DOCUMENTS));
const RUN_DATE = '2026-12-15';

let runDir: string;
let repoRoot: string;

beforeEach(() => {
  runDir = makeRunDir();
  repoRoot = makeRunDir();
});

afterEach(() => {
  removeRunDir(runDir);
  removeRunDir(repoRoot);
});

function check(files: ReadonlyMap<string, string>, change: Partial<GateInput> = {}, deps: GateDeps = {}): Promise<CheckedAttempt> {
  const documentType: ArticleType = change.documentType ?? 'propositions';
  return checkAttempt({
    attempt: 1,
    reply: replyWith(files),
    parts: articleParts({ electionMode: documentType === 'election-cycle', dokIds: DOCUMENTS.map(({ dokId }) => dokId) }),
    given: givenReferences({ texts: DOCUMENTS.map(({ dokId }) => dokId), addresses: DOCUMENTS.map(({ sourceUrl }) => sourceUrl) }),
    runDir,
    runDate: RUN_DATE,
    documentType,
    ...change,
  }, { repoRoot, ...deps });
}

const checksOf = ({ result }: CheckedAttempt): string[] => [...new Set(result.failures.map((failure) => failure.check))];

describe('a good article', () => {
  it('passes the four checks and is assembled', async () => {
    const { result, article, files } = await check(ORDINARY);
    expect(result).toEqual({ attempt: 1, passed: true, failures: [], leftOut: 0 });
    expect([...files.keys()]).toEqual([...ORDINARY.keys()]);
    expect(article?.title).toBe('Government asks parliament for SEK 4.5 billion more for rail');
    expect(article?.description).toContain('SEK 4.5 billion');
    expect(article?.words).toBeGreaterThan(500);
    expect(article?.markdown).toBe(readText(runDir, 'articles/propositions/article.md'));
    expect(article?.markdown).toContain('blob/main/analysis/daily/2026-12-15/propositions/executive-brief.md');
    expect(article?.markdown).not.toContain('Coverage Report');
  });

  it('gives the translator a description of whole sentences', async () => {
    const first = 'The state would spend SEK 4.5 billion more on rail upkeep from 2027 to 2030, HD03101.';
    const brief = (text: string) => withFile(ORDINARY, 'executive-brief.md', (old) => old.replace(/(## BLUF\n\n).*/, `$1${text}`));
    const cut = await check(brief(`${first} The money ${'goes to lines where trains run late '.repeat(6)}.`));
    expect(cut.article?.description).toBe(first);
    const short = await check(brief(`Yes. The money ${'goes to lines where trains run late, says HD03101, '.repeat(6)}.`));
    expect(short.article?.description).toMatch(/^Yes\. The money .*…$/);
  });

  it('passes the opening that the writer is asked for, and refuses one with the id in the next paragraph only', async () => {
    const sentences = 'The government wants to spend SEK 4.5 billion more on rail upkeep from 2027 to 2030. Trains on the busiest lines would run late less often if parliament agrees.';
    const rest = 'The proposal is called HD03101, and the Riksdag is to vote on it in the spring of 2027.';
    const opening = (text: string) => withFile(ORDINARY, 'executive-brief.md', (old) => old.replace(/(## BLUF\n\n).*/, `$1${text}`));
    const asked = await check(opening(`${sentences} ${rest}`));
    expect(asked.result.failures).toEqual([]);
    expect(asked.article?.description).toBe(sentences);
    const later = await check(opening(`${sentences}\n\n${rest}`));
    expect(checksOf(later)).toEqual(['validate-article']);
    expect(later.result.failures[0].message).toContain('0 evidence anchor(s)');
  });

  it('passes for the election as well, with its five extra files', async () => {
    const { result } = await check(goodFiles(subjectOf('election-cycle', DOCUMENTS)), { documentType: 'election-cycle' });
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it.each(['motions', 'committeeReports', 'interpellations'] as const)('passes for %s', async (documentType) => {
    const { result } = await check(goodFiles(subjectOf(documentType, DOCUMENTS)), { documentType });
    expect(result.failures).toEqual([]);
  });
});

describe('failures', () => {
  it('reports every check at once, in the fixed order (BR3.6)', async () => {
    const swedish = 'Regeringen föreslår att det är viktigt för landet och att den inte kommer att vara dyr enligt utskottet. ';
    let files = withFile(ORDINARY, 'executive-brief.md', (text) => text.replace('## Decisions This Brief Supports', '## Uses'));
    files = withFile(files, 'risk-assessment.md', (text) => `${text}\nAI_MUST_REPLACE and HD03999.\n`);
    files = withFile(files, 'forward-indicators.md', (text) => `${text}\n${swedish.repeat(5)}\n`);
    files = withFile(files, 'synthesis-summary.md', (text) => `${text}\n${'The plan is large. '.repeat(1_700)}\n`);
    const checked = await check(files);
    expect(checksOf(checked)).toEqual(['reply', 'length', 'no-stubs', 'executive-brief', 'validate-article', 'english-only']);
    expect(checked.result.passed).toBe(false);
    const messages = checked.result.failures.map(({ message }) => message);
    expect(messages).toContain('risk-assessment.md: the document id HD03999 was not given to you');
    expect(messages).toContain("executive-brief.md: missing 'Decisions' section");
    expect(messages.find((message) => message.startsWith('forward-indicators.md: '))).toMatch(/must be in English/);
    for (const message of messages) {
      expect(message.length).toBeLessThanOrEqual(300);
      expect(message).not.toContain(runDir);
    }
  });

  it('refuses the title of the day before', async () => {
    const brief = path.join(repoRoot, 'analysis/daily/2026-12-14/propositions');
    fs.mkdirSync(brief, { recursive: true });
    fs.writeFileSync(path.join(brief, 'executive-brief.md'), ORDINARY.get('executive-brief.md') ?? '');
    const checked = await check(ORDINARY);
    expect(checksOf(checked)).toEqual(['executive-brief']);
    expect(checked.result.failures[0].message).toContain('2026-12-14');
  });

  it('keeps 30 failures and counts the rest', async () => {
    const ids = Array.from({ length: 31 }, (_value, index) => `HD07${100 + index}`).join(', ');
    const { result } = await check(withFile(ORDINARY, 'risk-assessment.md', (text) => `${text}\nSee ${ids}.\n`));
    expect(result.failures).toHaveLength(30);
    expect(result).toMatchObject({ passed: false, leftOut: 1 });
  });

  it('assembles nothing when a file is missing', async () => {
    const files = new Map(ORDINARY);
    files.delete('risk-assessment.md');
    const checked = await check(files);
    expect(checksOf(checked)).toEqual(['reply']);
    expect(checked.article).toBeUndefined();
    expect(fs.readdirSync(path.join(runDir, 'articles/propositions'))).toEqual([]);
  });

  it('leaves no file of the first attempt behind', async () => {
    await check(ORDINARY);
    const files = new Map([...ORDINARY].filter(([name]) => !name.includes('HD03105')));
    await check(files, { attempt: 2 });
    expect(fs.readdirSync(path.join(runDir, 'articles/propositions/documents'))).toHaveLength(4);
  });
});

describe('length (BR3.3)', () => {
  /** Assembles for real, then makes the body exactly this long. */
  const withBodyOf = (length: number): GateDeps => ({
    assemble: (input) => {
      const result = aggregateAnalysis(input);
      const { body } = splitFrontMatter(result.markdown);
      return { ...result, markdown: `${result.markdown}${'x'.repeat(length - body.length)}` };
    },
  });

  it('accepts 36,000 characters', async () => {
    expect(checksOf(await check(ORDINARY, {}, withBodyOf(36_000)))).not.toContain('length');
  });

  it('refuses 36,001, and says how much to remove and from where', async () => {
    const { result } = await check(ORDINARY, {}, withBodyOf(36_001));
    const { message } = result.failures.find((failure) => failure.check === 'length') ?? { message: '' };
    expect(message).toContain('remove at least 501 characters');
    expect(message).toContain('leave out no file');
    expect(message).toContain('executive-brief.md (');
  });
});

describe('a hostile reply of the largest size (NFR2.4)', () => {
  it('is not assembled when it holds more than 1,000 odd marks', async () => {
    const checked = await check(withFile(ORDINARY, 'risk-assessment.md', (text) => `${text}\n${'< '.repeat(1_001)}\n`));
    expect(checked.result.failures).toEqual([{ check: 'reply', message: 'the files hold 1001 "<" and backtick characters, and were not checked further' }]);
    expect(checked.article).toBeUndefined();
    expect((await check(withFile(ORDINARY, 'risk-assessment.md', (text) => `${text}\n${'< '.repeat(1_000)}\n`))).article).toBeDefined();
  });

  it.each(['<', '[', '(', '9', 'h1', '`', '**', '<a ', '| ', '> ', 'a ', '# ', '<!--', '&#', ' ', '\n- '])('is checked within 5 seconds for a run of %j', async (piece) => {
    const room = 118_000 - replyWith(ORDINARY).length;
    const files = withFile(ORDINARY, 'risk-assessment.md', (text) => `${text}\n${piece.repeat(Math.floor(room / piece.length))}\nend\n`);
    const started = performance.now();
    await check(files);
    expect(performance.now() - started).toBeLessThan(5_000);
  });
});

describe('a tool that throws (BR3.1)', () => {
  const failing = (error: Error): GateDeps => ({ assemble: () => { throw error; } });

  it('is one failure of check assembly', async () => {
    const checked = await check(ORDINARY, {}, failing(new TypeError('cannot read\nthe file')));
    expect(checked.result.failures).toEqual([{ check: 'assembly', message: 'assembling failed: cannot read the file' }]);
    expect(checked.article).toBeUndefined();
  });

  it('is thrown on when it is a file error', async () => {
    const error = Object.assign(new Error('ENOSPC: no space left'), { code: 'ENOSPC', errno: -28, syscall: 'write' });
    await expect(check(ORDINARY, {}, failing(error))).rejects.toThrow('ENOSPC');
  });
});
