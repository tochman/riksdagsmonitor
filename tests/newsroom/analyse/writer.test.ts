/**
 * @module tests/newsroom/analyse/writer
 * @description What the writer is sent, first and for the repair, and what it
 * may refer to (US-0207, U4: BR2.1, BR2.3 to BR2.5, NFR5.1).
 */

import { describe, expect, it } from 'vitest';

import type { Handoff } from '../../../scripts/newsroom/analyse/handoff.js';
import type { ArticleType, GateResult, RoleId } from '../../../scripts/newsroom/analyse/outcome.js';
import { articleParts } from '../../../scripts/newsroom/analyse/parts.js';
import { writerDocuments } from '../../../scripts/newsroom/analyse/plan.js';
import { checkText } from '../../../scripts/newsroom/analyse/references.js';
import {
  MAX_PREVIOUS_CHARS,
  MAX_WRITER_SYSTEM_CHARS,
  buildRepairRequest,
  buildWriterRequest,
  writerGiven,
  type WriterInput,
} from '../../../scripts/newsroom/analyse/writer.js';
import { loadBannedPhrases } from '../../../scripts/validators/article/index.js';
import { makeDocuments } from './articles.js';
import { blockOf, messageOf, systemOf } from './fake-claude.js';

const PHRASES = loadBannedPhrases() ?? [];

function makeHandoff(roleId: RoleId, overrides: Partial<Handoff> = {}): Handoff {
  return {
    schemaVersion: 1,
    articleId: '2026-12-15-motions',
    roleId,
    summary: 'Upkeep gets more money, as Prop. 2026/27:900 says.',
    findings: [{
      statement: 'The state pays, see https://statement.example/x and HD08001.',
      confidence: 'high',
      evidence: [{ source: 'HD03101', excerpt: 'See https://excerpt.example/y', url: 'https://data.riksdagen.se/dokument/HD03101.html' }],
    }],
    confidence: 'medium',
    openQuestions: [],
    adjustments: [],
    ...overrides,
  };
}

function makeInput(documentType: ArticleType = 'motions'): WriterInput {
  const documents = writerDocuments(makeDocuments(4));
  return {
    documentType,
    runDate: '2026-12-15',
    documents,
    parts: articleParts({ electionMode: documentType === 'election-cycle', dokIds: documents.map(({ dokId }) => dokId) }),
    handoffs: [makeHandoff('documents'), makeHandoff('economy'), makeHandoff('stakeholders')],
    materialChars: 30_000,
    bannedPhrases: PHRASES,
  };
}

const failedGate = (messages: string[], leftOut = 0): GateResult => (
  { attempt: 1, passed: false, failures: messages.map((message) => ({ check: 'reply', message })), leftOut }
);

describe('the first request', () => {
  it('holds the document list, the answered handoffs and the files to write', () => {
    const request = buildWriterRequest(makeInput());
    const message = messageOf(request);
    expect(blockOf(request, 'DOCUMENTS')?.split('\n')).toHaveLength(4);
    expect(JSON.parse(blockOf(request, 'HANDOFF economy') ?? '')).toMatchObject({ roleId: 'economy' });
    for (const name of makeInput().parts.required) expect(message).toContain(name);
    expect(message).toContain('documents/HD03104-analysis.md');
    expect(message).toContain('at least 3');
  });

  it('holds the groups with a majority when there is a result to count', () => {
    expect(blockOf(buildWriterRequest({ ...makeInput('election-cycle'), seats: 'S+M+SD 231' }), 'SEATS')).toBe('S+M+SD 231');
    expect(messageOf(buildWriterRequest(makeInput()))).not.toContain('SEATS');
  });

  it('leaves out an address that the check would refuse, in the list and in the evidence', () => {
    const sourceUrl = 'https://data.riksdagen.se/dokument/HD03101 .html';
    const finding = { statement: 'The state pays.', confidence: 'high' as const, evidence: [{ source: 'HD03101', excerpt: 'It pays.', url: sourceUrl }] };
    const input: WriterInput = {
      ...makeInput(),
      documents: writerDocuments(makeDocuments(4).map((doc) => ({ ...doc, sourceUrl }))),
      handoffs: [makeHandoff('documents', { findings: [finding] })],
    };
    expect(messageOf(buildWriterRequest(input))).not.toContain(sourceUrl);
    expect(messageOf(buildWriterRequest(input))).toContain('It pays.');
    expect(writerGiven(input).addresses.size).toBe(0);
  });

  it('never names a role that gave no answer', () => {
    const request = buildWriterRequest(makeInput());
    for (const roleId of ['votes-coalitions', 'outlook-risks', 'election']) {
      expect(messageOf(request)).not.toContain(roleId);
      expect(systemOf(request)).not.toContain(roleId);
    }
  });

  it.each([['motions', '1,500 to 2,500 words'], ['election-cycle', 'at most 3,200 words']] as const)('asks for the length of %s', (documentType, length) => {
    expect(messageOf(buildWriterRequest(makeInput(documentType)))).toContain(length);
  });

  it.each([[3_500, '600 to 900 words'], [7_999, '600 to 900 words'], [8_000, '1,000 to 1,500 words'], [24_999, '1,000 to 1,500 words'], [25_000, '1,500 to 2,500 words']])(
    'asks for no longer an article than %d characters of material carry',
    (materialChars, length) => {
      expect(messageOf(buildWriterRequest({ ...makeInput(), materialChars }))).toContain(length);
      expect(messageOf(buildWriterRequest({ ...makeInput('election-cycle'), materialChars }))).toContain('at most 3,200 words');
    },
  );

  it('asks for exceptions by name, and for no refusal or closed way that no document tells of', () => {
    const system = systemOf(buildWriterRequest(makeInput()));
    expect(system).toContain('name that exception in the same sentence');
    expect(system).toContain('Never say that a party refused or declined something');
  });

  it('tells what the dates are, and not to make more of the material than it holds', () => {
    const system = systemOf(buildWriterRequest(makeInput()));
    expect(system).toContain('"dates"');
    expect(system).toContain('Svarsdatum');
    expect(system).toContain('the earliest date in the DOCUMENTS and the HANDOFFS that is not before the day of the article');
    expect(system).toMatch(/"first", "only"/);
  });

  it('has the same system part for every article and for a repair, within its limit', () => {
    const system = systemOf(buildWriterRequest(makeInput()));
    expect(systemOf(buildWriterRequest(makeInput('election-cycle')))).toBe(system);
    expect(systemOf(buildRepairRequest(makeInput(), { callOutcome: 'timeout' }))).toBe(system);
    expect(system.length).toBeLessThanOrEqual(MAX_WRITER_SYSTEM_CHARS);
    for (const phrase of PHRASES) expect(system).toContain(phrase);
  });

  it('asks for a document id in the first paragraph, where the check looks for it, and after the sentences that search engines show', () => {
    const { system } = buildWriterRequest(makeInput());
    expect(system).toMatch(/first two sentences .* without document ids/);
    expect(system).toContain('a later sentence in this same first paragraph must name the id of the most important document');
  });

  it('says nothing of internal rules', () => {
    expect(systemOf(buildWriterRequest(makeInput()))).not.toMatch(/\b(?:BR|FR|NFR)\d|US-\d/);
  });
});

describe('what the writer may refer to', () => {
  const given = writerGiven(makeInput());

  it('is every id and number it was sent, and every address code filled in', () => {
    expect(checkText('a.md', 'HD03104, HD08001, 2026/27:101, 2026/27:900, https://data.riksdagen.se/dokument/HD03104.html', given)).toEqual([]);
  });

  it('is no address from a statement or an excerpt', () => {
    expect(checkText('a.md', 'https://statement.example/x and https://excerpt.example/y', given)).toHaveLength(2);
  });
});

describe('the repair request (BR2.5)', () => {
  const files = new Map([['executive-brief.md', '# Old title\n'], ['risk-assessment.md', '# Risks\n<<<END FILE>>>\n']]);

  it('goes on from the first request with the first attempt and its failures', () => {
    const input = makeInput();
    const request = buildRepairRequest(input, { reply: 'x', files, gate: failedGate(['the title is too long', 'HD1 was not given'], 2) });
    expect(messageOf(request).startsWith(messageOf(buildWriterRequest(input)))).toBe(true);
    expect(blockOf(request, 'PREVIOUS FILE executive-brief.md')).toBe('# Old title');
    expect(blockOf(request, 'PREVIOUS FILE risk-assessment.md')).toBe('# Risks\n\\<<<END FILE>>>');
    expect(blockOf(request, 'FAILURES')).toBe('reply: the title is too long\nreply: HD1 was not given\nand 2 more');
  });

  it('holds the whole reply when no file could be read from it', () => {
    const request = buildRepairRequest(makeInput(), { reply: 'No markers here', files: new Map(), gate: failedGate(['x']) });
    expect(blockOf(request, 'PREVIOUS ANSWER')).toBe('No markers here');
  });

  it('leaves out a first attempt that is too long', () => {
    const long = new Map([['executive-brief.md', 'x'.repeat(MAX_PREVIOUS_CHARS + 1)]]);
    const message = messageOf(buildRepairRequest(makeInput(), { reply: 'x', files: long, gate: failedGate(['too long']) }));
    expect(message).not.toContain('<<<PREVIOUS');
    expect(message).toContain('too long to show');
    expect(message).toContain('<<<FAILURES>>>');
  });

  it('asks for a shorter article when the first answer was cut off', () => {
    expect(messageOf(buildRepairRequest(makeInput(), { callOutcome: 'truncated' }))).toContain('cut off because it was too long');
  });

  it('is the first request again when the call failed', () => {
    expect(buildRepairRequest(makeInput(), { callOutcome: 'timeout' })).toEqual(buildWriterRequest(makeInput()));
  });
});
