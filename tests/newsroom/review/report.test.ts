/**
 * @module tests/newsroom/review/report
 * @description How a reviewer's reply is read (US-0209: FR2.1 to FR2.6,
 * FR3.1, FR3.2, FR6.1). What cannot be read is never "no findings".
 */

import { describe, expect, it } from 'vitest';

import { MAX_EXPLANATION_CHARS, MAX_QUOTE_CHARS, MAX_UNDERSTOOD_CHARS, isReviewList, type Reviewer } from '../../../scripts/newsroom/review/outcome.js';
import { REVIEW_SCHEMAS, readReview, reportedOutcome, type ReviewReport } from '../../../scripts/newsroom/review/report.js';
import { FAKE_KEY } from '../helpers.js';
import { makeReview } from './reviews.js';

const TEXT = `# More money for rail

## What Happened
<!-- source: executive-brief.md :: https://example.org/executive-brief.md -->

The state would spend **SEK 4.5 billion** more on [rail upkeep](https://data.riksdagen.se/dokument/HD03101.html), HD03101.
Late trains cost
commuters   time.`;

const finding = (change: Record<string, unknown> = {}): Record<string, unknown> => (
  { grade: 'B', kind: 'unclear', quote: 'Late trains cost commuters time.', explanation: 'It does not say how much.', ...change }
);
const reply = (findings: unknown, understood: unknown = 'The state pays more.'): string => JSON.stringify({ understood, findings });

function report(text: string, reviewer: Reviewer = 'cold-reader'): ReviewReport {
  const read = readReview(text, reviewer, TEXT);
  if (!read.ok) throw new Error(read.detail);
  return read.report;
}

describe('readReview', () => {
  it('reads the cold reader\'s account and findings', () => {
    expect(report(`Here it is:\n${reply([finding()])}\n`)).toEqual({
      understood: 'The state pays more.',
      findings: [{ grade: 'B', kind: 'unclear', quote: 'Late trains cost commuters time.', quoteFound: true, explanation: 'It does not say how much.' }],
    });
  });

  it('reads every kind of finding from the source reviewer, and takes no account from it', () => {
    const kinds = ['unsupported', 'cannot-be-checked', 'smoothed-disagreement', 'judges-politics', 'cannot-be-false', 'other'];
    const read = report(reply(kinds.map((kind) => finding({ kind }))), 'source-reviewer');
    expect(read.findings.map(({ kind }) => kind)).toEqual(kinds);
    expect(read).not.toHaveProperty('understood');
  });

  it('reads an empty list as no findings', () => {
    expect(report(reply([])).findings).toEqual([]);
  });

  it('lowers "cannot be checked" from A to B, and nothing else', () => {
    const { findings } = report(reply([finding({ grade: 'A', kind: 'cannot-be-checked' }), finding({ grade: 'A', kind: 'unsupported' })]), 'source-reviewer');
    expect(findings.map(({ grade, kind }) => [grade, kind])).toEqual([['A', 'unsupported'], ['B', 'cannot-be-checked']]);
  });

  it('leaves out a finding that its own check found no fault in', () => {
    const { findings } = report(reply([finding({ grade: 'A', kind: 'unsupported', fault: 'none' }), finding({ fault: 'real' })]), 'source-reviewer');
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ grade: 'B', kind: 'unclear' });
    expect(findings[0]).not.toHaveProperty('fault');
  });

  it('keeps grade A only for a fault the reviewer is sure of', () => {
    const graded = (fault: unknown): string => report(reply([finding({ grade: 'A', kind: 'unsupported', fault })]), 'source-reviewer').findings[0].grade;
    expect([graded('real'), graded('unsure')]).toEqual(['A', 'B']);
    // What cannot be read never opens the gate.
    expect([graded(undefined), graded('maybe')]).toEqual(['A', 'A']);
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['two passages of the article', { kind: 'contradiction', conflictsWith: 'SEK 4.5 billion' }, 'A'],
    ['a passage that is not in the article', { kind: 'contradiction', conflictsWith: 'SEK 5 billion' }, 'B'],
    ['a quotation that is not in the article', { kind: 'contradiction', quote: 'Trains are never late.', conflictsWith: 'SEK 4.5 billion' }, 'B'],
    ['the same passage twice', { kind: 'contradiction', conflictsWith: 'Late trains **cost** commuters time.' }, 'B'],
    ['no second passage', { kind: 'contradiction', conflictsWith: '' }, 'B'],
    ['a judgement of politics', { kind: 'judges-politics' }, 'A'],
    ['figures that it could not add up', { kind: 'other' }, 'B'],
  ])('gives the cold reader\'s grade A on %s the right grade', (_name, change, grade) => {
    expect(report(reply([finding({ grade: 'A', ...change })])).findings[0].grade).toBe(grade);
  });

  it('reads grades, kinds and checks also when the capitals differ', () => {
    const read = report(reply([finding({ grade: 'a', kind: 'Unsupported' }), finding({ fault: 'None' })]), 'source-reviewer');
    expect(read.findings).toMatchObject([{ grade: 'A', kind: 'unsupported' }]);
  });

  it.each([
    ['over a line break and spaces', 'Late trains cost commuters time.', true],
    ['with its Markdown marks', '**SEK 4.5 billion** more on [rail upkeep](https://data.riksdagen.se/dokument/HD03101.html)', true],
    ['without its Markdown marks', 'would spend SEK 4.5 billion more on rail upkeep, HD03101', true],
    ['from the title', 'More money for rail', true],
    ['with another figure', 'SEK 5.4 billion more on rail upkeep', false],
    ['that the reviewer made up', 'Commuters are furious.', false],
    ['of marks only', '**', false],
    ['that is empty', '', false],
  ])('keeps a finding with a quotation %s', (_name, quote, quoteFound) => {
    expect(report(reply([finding({ quote })])).findings).toMatchObject([{ quote, quoteFound }]);
  });

  it('keeps a finding without a quotation, and one of an unknown kind', () => {
    expect(report(reply([finding({ quote: undefined, kind: 'praise' })])).findings).toMatchObject([{ kind: 'other', quote: '', quoteFound: false }]);
  });

  it('finds a quotation that runs past a comment, on one line or several', () => {
    const text = 'Late trains cost\n<!-- source: a.md -->\ncommuters\n<!-- source:\n  b.md -->\ntime.';
    const read = readReview(reply([finding()]), 'cold-reader', text);
    if (!read.ok) throw new Error(read.detail);
    expect(read.report.findings[0].quoteFound).toBe(true);
  });

  it('looks a long quotation up before it is cut, and bounds and redacts every text', () => {
    const long = 'The plan is open. '.repeat(60).trim();
    const read = readReview(reply([finding({ quote: long, explanation: `${FAKE_KEY}\n${'y'.repeat(900)}` })], 'x'.repeat(2_000)), 'cold-reader', long);
    if (!read.ok) throw new Error(read.detail);
    const [only] = read.report.findings;
    expect(only.quoteFound).toBe(true);
    expect(only.quote.length).toBeLessThanOrEqual(MAX_QUOTE_CHARS);
    expect(only.explanation.length).toBeLessThanOrEqual(MAX_EXPLANATION_CHARS);
    expect(only.explanation).not.toMatch(/sk-ant|\n/);
    expect(read.report.understood?.length).toBeLessThanOrEqual(MAX_UNDERSTOOD_CHARS);
  });

  it.each<[string, string, string]>([
    ['no JSON', 'I found nothing.', 'the reply holds no JSON object'],
    ['a list', '[]', 'the reply holds no JSON object'],
    ['a broken object', '{"findings": [', 'the reply holds JSON that cannot be read'],
    ['no findings field', JSON.stringify({ understood: 'x' }), 'missing or wrong field: findings'],
    ['findings that are no list', reply('none'), 'missing or wrong field: findings'],
    ['a finding that is no object', reply(['x']), 'missing or wrong field: findings[0]'],
    ['an unknown grade', reply([finding(), finding({ grade: 'D' })]), 'missing or wrong field: findings[1].grade'],
    ['a quotation that is no text', reply([finding({ quote: 3 })]), 'missing or wrong field: findings[0].quote'],
    ['no explanation', reply([finding({ explanation: ' ' })]), 'missing or wrong field: findings[0].explanation'],
    ['an explanation that cannot be shown', reply([finding({ explanation: '\u0001' })]), 'missing or wrong field: findings[0].explanation'],
    ['no account from the cold reader', JSON.stringify({ findings: [] }), 'missing or wrong field: understood'],
    ['a very long reply', 'x'.repeat(60_001), 'the reply is over 60,000 characters and was not read'],
  ])('refuses %s', (_name, text, detail) => {
    expect(readReview(text, 'cold-reader', TEXT)).toEqual({ ok: false, detail });
  });
});

describe('the absolute claims', () => {
  const ARTICLE = '# The vote\n\nEvery vote was recorded. No pair of parties has a majority. Only V was against.';
  const read = (claims: unknown, findings: unknown[] = [], reviewer: Reviewer = 'source-reviewer'): ReviewReport => {
    const result = readReview(JSON.stringify({ understood: 'x', claims, findings }), reviewer, ARTICLE);
    if (!result.ok) throw new Error(result.detail);
    return result.report;
  };
  const verdicts = (...names: unknown[]): unknown[] => names.map((verdict, index) => ({ number: index + 1, basis: `Basis ${index + 1}.`, verdict }));

  it('give no finding when every one holds', () => {
    expect(read(verdicts('holds', 'holds', 'Holds')).findings).toEqual([]);
  });

  it('give an A finding when wrong and a B when nobody can tell, with the sentence and the basis', () => {
    expect(read(verdicts('wrong', 'cannot-tell', 'holds')).findings).toEqual([
      { grade: 'A', kind: 'unsupported', quote: 'Every vote was recorded.', quoteFound: true, explanation: 'Basis 1.' },
      { grade: 'B', kind: 'cannot-be-checked', quote: 'No pair of parties has a majority.', quoteFound: true, explanation: 'Basis 2.' },
    ]);
  });

  it.each<[string, unknown]>([['no list', undefined], ['an empty list', []], ['other numbers', [{ number: 9, basis: 'x', verdict: 'holds' }]], ['an unknown verdict', verdicts('maybe', 'perhaps', 1)]])('show a person every claim that was passed over, after %s', (_name, claims) => {
    const { findings } = read(claims);
    expect(findings.map(({ grade, kind }) => `${grade} ${kind}`)).toEqual(Array(3).fill('C cannot-be-checked'));
    expect(findings[0].explanation).toContain('did not say');
  });

  it('take the first answer, and say something also without a basis', () => {
    expect(read([{ number: 1, basis: ' ', verdict: 'wrong' }, ...verdicts('holds', 'holds', 'holds')]).findings).toMatchObject([{ grade: 'A', explanation: expect.stringMatching(/exception/) as string }]);
  });

  it('are not reported twice, unless the claim is the graver finding', () => {
    const reported = (grade: string): unknown => finding({ grade, kind: 'unsupported', quote: 'Every vote' });
    expect(read(verdicts('wrong', 'holds', 'holds'), [reported('A')]).findings).toHaveLength(1);
    expect(read(verdicts('wrong', 'holds', 'holds'), [reported('B')]).findings.map(({ grade }) => grade)).toEqual(['A', 'B']);
  });

  it('are no matter of the cold reader, which has no source', () => {
    expect(read(undefined, [], 'cold-reader').findings).toEqual([]);
  });
});

describe('reportedOutcome', () => {
  it('sorts A, B, C and keeps 15, so that an A finding is the last to be cut', () => {
    const grades = [...'CCCBBBBBBBBBBBBBAA'];
    const all = report(reply(grades.map((grade, index) => finding({ grade, kind: 'judges-politics', explanation: `Number ${index}.` }))));
    expect(all.findings).toHaveLength(18);
    const outcome = reportedOutcome('cold-reader', all);
    expect(outcome.findings.map(({ grade }) => grade).join('')).toBe('AABBBBBBBBBBBBB');
    expect(outcome.findings[0].explanation).toBe('Number 16.');
    expect(outcome.leftOut).toEqual({ A: 0, B: 0, C: 3 });
    expect(isReviewList([outcome, makeReview('source-reviewer')])).toBe(true);
  });

  it('counts A findings beyond 15', () => {
    const outcome = reportedOutcome('cold-reader', report(reply(Array.from({ length: 17 }, () => finding({ grade: 'A', kind: 'judges-politics' })))));
    expect(outcome.leftOut).toEqual({ A: 2, B: 0, C: 0 });
  });
});

describe('the forms of the answers', () => {
  it.each(['cold-reader', 'source-reviewer'] as const)('has the %s explain first, then check, then grade', (reviewer) => {
    const { items } = REVIEW_SCHEMAS[reviewer].properties.findings;
    const order = Object.keys(items.properties);
    expect(items.required).toEqual(order);
    expect(order.slice(-4)).toEqual(['explanation', 'fault', 'kind', 'grade']);
    expect(order.includes('conflictsWith')).toBe(reviewer === 'cold-reader');
  });
});
