/**
 * @module tests/newsroom/analyse/limits.contract
 * @description The largest request of each kind fits U1's input cap, counted
 * at 3 characters a token and with the 5 % U1 adds (US-0207, U4: NFR2.5).
 */

import { describe, expect, it } from 'vitest';

import { MAX_HANDOFF_CHARS, type Handoff } from '../../../scripts/newsroom/analyse/handoff.js';
import { MAX_GATE_FAILURES, MAX_MESSAGE_CHARS, ROLE_IDS } from '../../../scripts/newsroom/analyse/outcome.js';
import { articleParts } from '../../../scripts/newsroom/analyse/parts.js';
import { MAX_WRITER_LIST_CHARS, writerDocuments, type PlannedArticle } from '../../../scripts/newsroom/analyse/plan.js';
import { MAX_GUIDE_CHARS, ROLES, rolesFor } from '../../../scripts/newsroom/analyse/roles.js';
import { MAX_SEAT_CHARS } from '../../../scripts/newsroom/analyse/seats.js';
import { MAX_INSTRUCTION_CHARS, buildSpecialistRequest } from '../../../scripts/newsroom/analyse/specialist.js';
import {
  MAX_PREVIOUS_CHARS,
  MAX_WRITER_SYSTEM_CHARS,
  buildRepairRequest,
  buildWriterRequest,
  type WriterInput,
} from '../../../scripts/newsroom/analyse/writer.js';
import { CORRECTION_SCHEMA, MAX_CORRECTION_SYSTEM_CHARS, buildCorrectionRequest, openFindings } from '../../../scripts/newsroom/review/correct.js';
import { MAX_EXPLANATION_CHARS, MAX_QUOTE_CHARS, MAX_REVIEW_FINDINGS } from '../../../scripts/newsroom/review/outcome.js';
import { MAX_ENGLISH_CHARS } from '../../../scripts/newsroom/translate/types.js';
import { DIGEST_MAX_CHARS, DOCUMENT_SET_TOKEN_BUDGET } from '../../../scripts/newsroom/bundle/types.js';
import type { ClaudeRequest } from '../../../scripts/newsroom/claude/gateway.js';
import { CALL_KIND_LIMITS } from '../../../scripts/newsroom/claude/limits.js';
import type { CallKind } from '../../../scripts/newsroom/shared/types.js';
import { makeBundleDocument } from '../bundle/builders.js';
import { makeFinding, makeReview } from '../review/reviews.js';
import { makeDocuments } from './articles.js';
import { messageOf, systemOf } from './fake-claude.js';

const CHARS_PER_TOKEN = 3;
const MARGIN = 1.05;

/** Checks a request whose system part is as large as it may become. */
function fits(kind: CallKind, request: ClaudeRequest, systemChars: number): void {
  const characters = systemChars + messageOf(request).length;
  expect(Math.ceil(Math.ceil(characters / CHARS_PER_TOKEN) * MARGIN)).toBeLessThanOrEqual(CALL_KIND_LIMITS[kind].maxInputTokens);
}

describe('request sizes against the input caps', () => {
  it.each(ROLES.map((role) => role.roleId))('fits the largest document set and digests for %s', (roleId) => {
    // As many small documents as the budget holds, since each adds a line of its own.
    const doc = makeBundleDocument();
    const count = Math.floor((DOCUMENT_SET_TOKEN_BUDGET * CHARS_PER_TOKEN) / JSON.stringify(doc).length);
    const article: PlannedArticle = {
      articleId: '2026-12-15-motions',
      documentType: 'motions',
      runDate: '2026-12-15',
      window: { start: '2026-12-14', end: '2026-12-14', basisDate: '2026-12-15' },
      electionMode: false,
      foundCount: 500,
      nothingToRead: false,
      roles: rolesFor(false),
      documents: Array.from({ length: count }, () => doc),
      leftOutCount: 100,
      digests: (['votes', 'calendar', 'imf', 'scb', 'riksbank', 'europe'] as const).map((name) => ({ name, digest: 'x'.repeat(DIGEST_MAX_CHARS) })),
    };
    const role = ROLES.find((item) => item.roleId === roleId) ?? ROLES[0];
    const request = buildSpecialistRequest(role, 'g', article);
    expect(systemOf(request).length + JSON.stringify(request.answerSchema).length).toBeLessThanOrEqual(MAX_INSTRUCTION_CHARS);
    fits('specialist', request, MAX_INSTRUCTION_CHARS + MAX_GUIDE_CHARS);
  });

  const documents = writerDocuments(makeDocuments(30).map((doc) => ({ ...doc, title: 'x'.repeat(290) })));
  const handoff = (roleId: Handoff['roleId']): Handoff => {
    const empty: Handoff = { schemaVersion: 1, articleId: 'a', roleId, summary: '', findings: [], confidence: 'low', openQuestions: [], adjustments: [] };
    return { ...empty, summary: 'x'.repeat(MAX_HANDOFF_CHARS - JSON.stringify(empty).length) };
  };
  const input: WriterInput = {
    documentType: 'election-cycle',
    runDate: '2026-12-15',
    documents,
    parts: articleParts({ electionMode: true, dokIds: documents.map(({ dokId }) => dokId) }),
    handoffs: ROLE_IDS.map(handoff),
    materialChars: 100_000,
    bannedPhrases: [],
    seats: 'x'.repeat(MAX_SEAT_CHARS),
  };

  it('fits six full handoffs and a full document list in a writer call', () => {
    expect(documents.map((entry) => JSON.stringify(entry)).join('\n').length).toBeGreaterThan(MAX_WRITER_LIST_CHARS - 600);
    const request = buildWriterRequest(input);
    expect(messageOf(request).length).toBeGreaterThan(6 * MAX_HANDOFF_CHARS);
    fits('writer', request, MAX_WRITER_SYSTEM_CHARS);
  });

  it('fits the longest first attempt and a full list of failures as well in a repair call', () => {
    const names = [...input.parts.required, ...input.parts.notes];
    const files = new Map(names.map((name) => [name, 'x'.repeat(Math.floor(MAX_PREVIOUS_CHARS / names.length))]));
    const failures = Array.from({ length: MAX_GATE_FAILURES }, () => ({ check: 'validate-article' as const, message: 'x'.repeat(MAX_MESSAGE_CHARS) }));
    const request = buildRepairRequest(input, { reply: '', files, gate: { attempt: 1, passed: false, failures, leftOut: 1_000 } });
    expect(messageOf(request)).toContain('<<<PREVIOUS FILE');
    fits('writer-repair', request, MAX_WRITER_SYSTEM_CHARS);
  });

  it('fits the longest article and as many findings as two reviews can have in the correction', () => {
    const names = [...input.parts.required, ...input.parts.notes];
    const files = new Map(names.map((name) => [name, 'x'.repeat(Math.floor(MAX_ENGLISH_CHARS / names.length))]));
    const findings = Array.from({ length: MAX_REVIEW_FINDINGS }, () => makeFinding({ quote: 'x'.repeat(MAX_QUOTE_CHARS), explanation: 'x'.repeat(MAX_EXPLANATION_CHARS) }));
    const open = openFindings([makeReview('cold-reader', { findings }), makeReview('source-reviewer', { findings })]);
    expect(open).toHaveLength(2 * MAX_REVIEW_FINDINGS);
    const request = buildCorrectionRequest(input, files, open);
    expect(systemOf(request).length + JSON.stringify(CORRECTION_SCHEMA).length).toBeLessThanOrEqual(MAX_CORRECTION_SYSTEM_CHARS);
    fits('correction', request, MAX_CORRECTION_SYSTEM_CHARS);
  });
});
