/**
 * @module tests/newsroom/translate/limits.contract.test
 * @description The translator's own size limits fit U1's input caps, with the
 * 5 % margin U1 adds to every count (US-0508, U3: NFR1.2, NFR1.3,
 * security-design §1). Both requests are built at their largest, and counted
 * at 3 characters per token, the estimate BR1.9 uses.
 */

import { describe, expect, it } from 'vitest';

import { CALL_KIND_LIMITS } from '../../../scripts/newsroom/claude/limits.js';
import type { ClaudeRequest } from '../../../scripts/newsroom/claude/gateway.js';
import type { CallKind } from '../../../scripts/newsroom/shared/types.js';
import { buildRepairRequest, buildRequest } from '../../../scripts/newsroom/translate/prompt.js';
import {
  MAX_ENGLISH_CHARS,
  MAX_MISMATCHES,
  MAX_MISMATCH_CHARS,
  MAX_ORIGINALS_CHARS,
  MAX_REPAIR_SWEDISH_TOKENS,
  MAX_SYSTEM_CHARS,
  makeMismatch,
  type ArticleTexts,
} from '../../../scripts/newsroom/translate/types.js';
import { replyFor } from './articles.js';

const CHARS_PER_TOKEN = 3;
const MARGIN = 1.05;

const longest: ArticleTexts = { title: 't'.repeat(100), description: 'd'.repeat(200), body: 'e'.repeat(MAX_ENGLISH_CHARS) };

const originals = ['o'.repeat(MAX_ORIGINALS_CHARS)];

/** The tokens of a request whose system part is as large as it may become. */
function tokens({ messages }: ClaudeRequest): number {
  const characters = messages.reduce((sum, { content }) => sum + (typeof content === 'string' ? content.length : 0), MAX_SYSTEM_CHARS);
  expect(characters).toBeGreaterThan(MAX_SYSTEM_CHARS);
  return Math.ceil(characters / CHARS_PER_TOKEN);
}

function fits(kind: CallKind, request: ClaudeRequest): void {
  expect(Math.ceil(tokens(request) * MARGIN)).toBeLessThanOrEqual(CALL_KIND_LIMITS[kind].maxInputTokens);
}

describe('request sizes against the input caps', () => {
  it('fits the longest article in a translation call', () => {
    fits('translation', buildRequest(longest, originals));
  });

  it('fits the longest article, the largest Swedish text and a full mismatch list in a repair call', () => {
    const room = MAX_REPAIR_SWEDISH_TOKENS * CHARS_PER_TOKEN;
    const swedish: ArticleTexts = { title: 't'.repeat(100), description: 'd'.repeat(200), body: '' };
    swedish.body = 's'.repeat(room - replyFor(swedish).length);
    expect(replyFor(swedish)).toHaveLength(room);
    const mismatches = Array.from({ length: MAX_MISMATCHES }, () => makeMismatch('english-left', 'different', 'x'.repeat(MAX_MISMATCH_CHARS)));
    fits('translation-repair', buildRepairRequest(longest, swedish, { mismatches, leftOut: 100_000 }, originals));
  });
});
