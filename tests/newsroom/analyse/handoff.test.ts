/**
 * @module tests/newsroom/analyse/handoff
 * @description Reading a specialist's reply: the schema, the evidence that
 * must come from the bundle, the addresses code fills in, and the cutting of
 * what is too long (US-0207, U4: BR1.4 to BR1.6).
 */

import { describe, expect, it } from 'vitest';

import { parseEvidence } from '../../../scripts/article-feed/evidence.js';
import {
  HANDOFF_SCHEMA,
  MAX_HANDOFF_CHARS,
  articleEvidence,
  handoffSources,
  readHandoff,
  type Handoff,
  type HandoffResult,
} from '../../../scripts/newsroom/analyse/handoff.js';
import { makeBundleDocument, makeElectionContext, makeResultSummary } from '../bundle/builders.js';

const IDENTITY = { articleId: '2026-12-15-committeeReports', roleId: 'documents' } as const;
const URL_1 = 'https://data.riksdagen.se/dokument/HD01FiU1.html';

const SOURCES = handoffSources({ documents: [makeBundleDocument()], digests: ['imf'] });

function finding(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    statement: 'The committee backs the budget frame.',
    confidence: 'high',
    evidence: [{ source: 'HD01FiU1', excerpt: 'The committee proposes the frame.' }],
    ...overrides,
  };
}

function reply(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ summary: 'The budget frame passes.', findings: [finding()], confidence: 'medium', openQuestions: ['Who votes no?'], ...overrides });
}

function read(text: string, sources = SOURCES): HandoffResult {
  return readHandoff(text, IDENTITY, sources);
}

function accepted(text: string, sources = SOURCES): Handoff {
  const result = read(text, sources);
  if (!result.ok) throw new Error(result.detail);
  return result.handoff;
}

describe('the schema (BR1.4)', () => {
  it('accepts a valid reply and sets the ids and the address itself', () => {
    expect(accepted(reply())).toEqual({
      schemaVersion: 1,
      ...IDENTITY,
      summary: 'The budget frame passes.',
      findings: [{
        statement: 'The committee backs the budget frame.',
        confidence: 'high',
        evidence: [{ source: 'HD01FiU1', excerpt: 'The committee proposes the frame.', url: URL_1 }],
      }],
      confidence: 'medium',
      openQuestions: ['Who votes no?'],
      adjustments: [],
    });
  });

  it('ignores text around the JSON', () => {
    expect(accepted(`Here is my handoff:\n\`\`\`json\n${reply()}\n\`\`\`\nDone.`).summary).toBe('The budget frame passes.');
  });

  it.each([
    ['no JSON at all', 'I could not find anything.', 'the reply holds no JSON object'],
    ['broken JSON', '{"summary": "x", ', 'the reply holds JSON that cannot be read'],
    ['a list', '[1, 2]', 'the reply holds no JSON object'],
    ['two objects', `${reply()} and ${reply()}`, 'the reply holds JSON that cannot be read'],
  ])('refuses %s', (_name, text, detail) => {
    expect(read(text)).toEqual({ ok: false, detail });
  });

  it.each([
    ['a missing summary', { summary: undefined }, 'summary'],
    ['a blank summary', { summary: '  ' }, 'summary'],
    ['a summary that is a number', { summary: 4 }, 'summary'],
    ['findings that are no list', { findings: 'none' }, 'findings'],
    ['an unknown confidence', { confidence: 'certain' }, 'confidence'],
    ['open questions that are no texts', { openQuestions: [1] }, 'openQuestions'],
    ['a finding without a statement', { findings: [finding({ statement: undefined })] }, 'findings[0].statement'],
    ['a finding with a wrong confidence', { findings: [finding(), finding({ confidence: 1 })] }, 'findings[1].confidence'],
    ['evidence that is a text', { findings: [finding({ evidence: 'HD01FiU1' })] }, 'findings[0].evidence'],
    ['evidence without an excerpt', { findings: [finding({ evidence: [{ source: 'HD01FiU1' }] })] }, 'findings[0].evidence[0]'],
  ])('refuses %s and names the field', (_name, change, field) => {
    expect(read(reply(change))).toEqual({ ok: false, detail: `missing or wrong field: ${field}` });
  });

  it('copies known fields only', () => {
    const body = reply({
      articleId: 'another', roleId: 'economy', schemaVersion: 9, adjustments: ['mine'], extra: 1,
      findings: [finding({ evidence: [{ source: 'HD01FiU1', excerpt: 'x', url: 'https://evil.example/' }] })],
    });
    const text = `{"__proto__":{"polluted":true},${body.slice(1)}`;
    const handoff = accepted(text);
    expect(handoff).toMatchObject({ ...IDENTITY, schemaVersion: 1, adjustments: [] });
    expect(handoff.findings[0].evidence[0].url).toBe(URL_1);
    expect(Object.keys(handoff).sort()).toEqual(['adjustments', 'articleId', 'confidence', 'findings', 'openQuestions', 'roleId', 'schemaVersion', 'summary']);
    expect('polluted' in handoff).toBe(false);
  });
});

describe('evidence (BR1.6)', () => {
  it('drops evidence from an unknown source without naming it', () => {
    const handoff = accepted(reply({
      findings: [finding({ evidence: [{ source: 'HD01XX99', excerpt: 'invented' }, { source: 'HD01FiU1', excerpt: 'real' }] })],
    }));
    expect(handoff.findings[0].evidence.map((item) => item.source)).toEqual(['HD01FiU1']);
    expect(handoff.adjustments).toEqual(['1 evidence item dropped: source not given to this role']);
  });

  it('drops a finding with no evidence left, and fails when none is left', () => {
    const invented = finding({ evidence: [{ source: 'HD01XX99', excerpt: 'x' }] });
    expect(accepted(reply({ findings: [invented, finding()] })).findings).toHaveLength(1);
    expect(read(reply({ findings: [invented, finding({ evidence: [] })] }))).toEqual({ ok: false, detail: 'no finding rests on a source the role was given' });
    expect(read(reply({ findings: [] })).ok).toBe(false);
  });

  it('keeps a context digest as source, without an address', () => {
    const handoff = accepted(reply({ findings: [finding({ evidence: [{ source: 'imf', excerpt: 'GDP 1.9' }] })] }));
    expect(handoff.findings[0].evidence).toEqual([{ source: 'imf', excerpt: 'GDP 1.9' }]);
  });

  it('accepts a formation document and the election result, with the address of the file the result was read from', () => {
    const election = { context: makeElectionContext(), summary: makeResultSummary() };
    const sources = handoffSources({ documents: [...election.context.formationDocuments], digests: [], election });
    const text = reply({ findings: [finding({ evidence: [{ source: 'HD01Prot1', excerpt: 'a' }, { source: 'election-result', excerpt: 'S 107' }] })] });
    expect(accepted(text, sources).findings[0].evidence.map((item) => item.url)).toEqual([URL_1, 'https://resultat.val.se/rd/result.json']);
  });

  it('gives the election result the address of its page for readers, when there is one', () => {
    const base = makeElectionContext();
    const context = { ...base, resultFiles: base.resultFiles.map((file) => ({ ...file, pageUrl: 'https://resultat.val.se/val2026/RD?r=S' })) };
    const sources = handoffSources({ documents: [], digests: [], election: { context, summary: makeResultSummary() } });
    expect(sources.get('election-result')).toBe('https://resultat.val.se/val2026/RD?r=S');
  });

  it('gives the election result no address when no file matches, and refuses it without a summary', () => {
    const text = reply({ findings: [finding({ evidence: [{ source: 'election-result', excerpt: 'S 107' }] })] });
    const context = makeElectionContext();
    const other = handoffSources({ documents: [], digests: [], election: { context, summary: makeResultSummary({ sourceFile: 'election-cycle/valse/other.json' }) } });
    expect(accepted(text, other).findings[0].evidence).toEqual([{ source: 'election-result', excerpt: 'S 107' }]);
    expect(read(text, handoffSources({ documents: [], digests: [], election: { context } })).ok).toBe(false);
  });
});

describe('the evidence of an article (US-0210: FR3.1)', () => {
  const article = {
    articleId: IDENTITY.articleId,
    window: { start: '2026-12-08', end: '2026-12-14' },
    documents: [
      makeBundleDocument({ title: `Budget\n${'för staten '.repeat(40)}`, published: '2026-12-09' }),
      makeBundleDocument({ dokId: 'HE01FiU2', title: ' ', published: '2026-12-10', sourceUrl: 'https://data.riksdagen.se/a"b' }),
    ],
  };

  it('is accepted by the check, with whole titles and only addresses that may be published', () => {
    const evidence = parseEvidence(JSON.stringify(articleEvidence(article, [accepted(reply())])), IDENTITY.articleId);
    expect(evidence.covers).toEqual({ start: '2026-12-08', end: '2026-12-14' });
    expect(evidence.documents).toEqual([
      { id: 'HD01FiU1', title: `Budget ${'för staten '.repeat(40)}`.trim(), published: '2026-12-09', url: URL_1 },
      { id: 'HE01FiU2', title: 'HE01FiU2', published: '2026-12-10' },
    ]);
    expect(evidence.specialists).toHaveLength(1);
    expect(evidence).not.toHaveProperty('corrections');
  });

  it('covers the oldest document too, which in an election article is from before the run', () => {
    const documents = [makeBundleDocument({ published: '2026-09-20' })];
    expect(articleEvidence({ ...article, documents }, []).covers).toEqual({ start: '2026-09-20', end: '2026-12-14' });
  });
});

describe('too long is cut, not refused (BR1.5)', () => {
  it('cuts lists and texts to their maximum and says so', () => {
    const handoff = accepted(reply({
      summary: 's'.repeat(900),
      findings: Array.from({ length: 9 }, (_value, index) => finding({ statement: `Statement ${index + 1}` })),
      openQuestions: Array.from({ length: 6 }, () => 'q'.repeat(301)),
    }));
    expect(handoff.summary).toHaveLength(800);
    expect(handoff.findings.map((item) => item.statement)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((number) => `Statement ${number}`));
    expect(handoff.openQuestions.map((item) => item.length)).toEqual([300, 300, 300, 300, 300]);
    expect(handoff.adjustments).toEqual(['findings cut from 9 to 8', 'open questions cut from 6 to 5', '6 texts cut to the maximum length']);
  });

  it('cuts evidence after the unknown sources are gone', () => {
    const evidence = [{ source: 'nope', excerpt: 'x' }, ...Array.from({ length: 5 }, (_value, index) => ({ source: 'HD01FiU1', excerpt: `e${index}` }))];
    expect(accepted(reply({ findings: [finding({ evidence })] })).findings[0].evidence.map((item) => item.excerpt)).toEqual(['e0', 'e1', 'e2', 'e3']);
  });

  it('keeps the largest handoff within 12,000 characters, addresses and adjustments included', () => {
    const longest = '"'.repeat(1_000);
    const evidence = Array.from({ length: 6 }, () => ({ source: 'HD01FiU1', excerpt: longest }));
    const handoff = accepted(reply({
      summary: longest,
      findings: Array.from({ length: 12 }, () => finding({ statement: longest, evidence: [{ source: 'no', excerpt: '' }, ...evidence] })),
      openQuestions: Array.from({ length: 9 }, () => longest),
    }));
    expect(JSON.stringify(handoff).length).toBeLessThanOrEqual(MAX_HANDOFF_CHARS);
    expect(handoff.findings.length).toBeGreaterThanOrEqual(1);
    expect(handoff.adjustments.length).toBeLessThanOrEqual(10);
    expect(handoff.adjustments.every((line) => line.length <= 120)).toBe(true);
    expect(handoff.adjustments.at(-1)).toMatch(/^\d findings? dropped to keep the handoff within 12,000 characters$/);
  });

  it('makes every text one line', () => {
    expect(accepted(reply({ summary: `one\ntwo${String.fromCodePoint(0x2028)}three\tfour` })).summary).toBe('one two three four');
  });
});

describe('the form of the answer', () => {
  it('asks for the fields that are read, and closes every object', () => {
    const whole = JSON.parse(reply()) as Record<string, unknown>;
    expect(HANDOFF_SCHEMA.required).toEqual(Object.keys(whole));
    expect(HANDOFF_SCHEMA.properties.findings.items.required).toEqual(Object.keys(finding()));
    const objects = JSON.stringify(HANDOFF_SCHEMA).match(/"type":"object"/g) ?? [];
    expect(JSON.stringify(HANDOFF_SCHEMA).match(/"additionalProperties":false/g)).toHaveLength(objects.length);
  });

  it('reads a confidence also when the capitals differ', () => {
    expect(read(reply({ confidence: 'High' }))).toMatchObject({ ok: true, handoff: { confidence: 'high' } });
  });
});
