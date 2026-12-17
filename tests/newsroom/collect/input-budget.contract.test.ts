/**
 * @module tests/newsroom/collect/input-budget.contract.test
 * @description Pins a specialist's input budget against U1's cap (US-0207,
 * U2: BR2.6, NFR7.4). It reads the cap from `scripts/newsroom/claude/limits.ts`,
 * so a change to the cap breaks this test. This file is the one allowed
 * reader of `claude/` outside `scripts/newsroom/`.
 */

import { describe, expect, it } from 'vitest';

import { ROLES, readGuides } from '../../../scripts/newsroom/analyse/roles.js';
import { MAX_SEAT_CHARS } from '../../../scripts/newsroom/analyse/seats.js';
import { MAX_INSTRUCTION_CHARS } from '../../../scripts/newsroom/analyse/specialist.js';
import { CALL_KIND_LIMITS } from '../../../scripts/newsroom/claude/limits.js';
import {
  DIGEST_MAX_CHARS,
  DOCUMENT_SET_TOKEN_BUDGET,
  SPECIALIST_INPUT_BUDGET,
} from '../../../scripts/newsroom/bundle/types.js';
import { estimateTextTokens } from '../../../scripts/newsroom/collect/fill.js';

/** U1 refuses a call when ceil(count x 1.05) exceeds the cap. */
const COUNT_MARGIN = 1.05;

/**
 * What the API counted on 2026-12-17, in characters per token: 2.20 to 2.23
 * with six committee reports in the set, 2.31 to 2.34 with two. The sets are
 * filled by characters / 3, so the cap has to hold the difference. Two
 * specialists of that day's election run were refused at 28,917 and 29,949.
 */
const MEASURED_CHARS_PER_TOKEN = 2.2;
/** The election result, the groups with a majority, and the lines around the parts. */
const OTHER_CHARS = 1_200 + MAX_SEAT_CHARS;

describe('specialist input budget (BR2.6)', () => {
  it('fits 4,000 + 5,000 + 18,000 + 1,571 under the specialist cap / 1.05', () => {
    const usable = Math.floor(CALL_KIND_LIMITS.specialist.maxInputTokens / COUNT_MARGIN);
    const parts = SPECIALIST_INPUT_BUDGET;
    expect([parts.roleGuide, parts.contextDigests, parts.documentSet, parts.instructions]).toEqual([4_000, 5_000, 18_000, 1_571]);
    expect(parts.roleGuide + parts.contextDigests + parts.documentSet + parts.instructions).toBeLessThanOrEqual(usable);
  });

  it.each(ROLES.map((role) => [role.roleId, role] as const))('holds a full request of %s, counted as the API counts', (roleId, role) => {
    const chars = MAX_INSTRUCTION_CHARS + (readGuides().get(roleId) ?? '').length
      + 3 * DOCUMENT_SET_TOKEN_BUDGET + role.contextParts.length * DIGEST_MAX_CHARS + OTHER_CHARS;
    expect(Math.ceil((chars / MEASURED_CHARS_PER_TOKEN) * COUNT_MARGIN)).toBeLessThanOrEqual(CALL_KIND_LIMITS.specialist.maxInputTokens);
  });

  it('keeps the document set budget at the set part', () => {
    expect(DOCUMENT_SET_TOKEN_BUDGET).toBe(SPECIALIST_INPUT_BUDGET.documentSet);
  });

  it('keeps the digests of every role, each at its character cap, inside the context part', () => {
    const worstCase = Math.max(...ROLES.map(({ contextParts }) => contextParts.length)) * estimateTextTokens('x'.repeat(DIGEST_MAX_CHARS));
    expect(DIGEST_MAX_CHARS).toBeLessThanOrEqual(4_000);
    expect(worstCase).toBeLessThanOrEqual(SPECIALIST_INPUT_BUDGET.contextDigests);
  });
});
