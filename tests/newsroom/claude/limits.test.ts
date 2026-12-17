/**
 * @module tests/newsroom/claude/limits
 * @description Fixed model, input cap, max_tokens and effort per call kind
 * (U1 BR2.1, NFR7.3, entities.md CallKindLimits).
 */

import { describe, expect, it } from 'vitest';

import {
  CALL_KIND_LIMITS,
  CALL_TIMEOUT_MS,
  CEILING_MICROS,
  COUNT_TIMEOUT_MS,
  JOB_DEADLINE_MS,
  MAX_ATTEMPTS,
  WEEKLY_CEILING_MICROS,
} from '../../../scripts/newsroom/claude/limits.js';

describe('CALL_KIND_LIMITS', () => {
  it('holds the model, input cap and max_tokens of every kind', () => {
    expect(CALL_KIND_LIMITS).toEqual({
      specialist: { model: 'claude-sonnet-5-5', maxInputTokens: 36_000, maxOutputTokens: 6_000, effort: 'medium' },
      writer: { model: 'claude-opus-5-5', maxInputTokens: 40_000, maxOutputTokens: 16_000, effort: 'medium' },
      'writer-repair': { model: 'claude-opus-5-5', maxInputTokens: 60_000, maxOutputTokens: 16_000, effort: 'medium' },
      translation: { model: 'claude-sonnet-5-5', maxInputTokens: 18_000, maxOutputTokens: 20_000, effort: 'low' },
      'translation-repair': { model: 'claude-sonnet-5-5', maxInputTokens: 40_000, maxOutputTokens: 20_000, effort: 'low' },
      'cold-review': { model: 'claude-sonnet-5-5', maxInputTokens: 18_000, maxOutputTokens: 6_000, effort: 'medium' },
      'source-review': { model: 'claude-sonnet-5-5', maxInputTokens: 70_000, maxOutputTokens: 8_000, effort: 'medium' },
      correction: { model: 'claude-opus-5-5', maxInputTokens: 60_000, maxOutputTokens: 8_000, effort: 'medium' },
      'weekly-review': { model: 'claude-sonnet-5-5', maxInputTokens: 160_000, maxOutputTokens: 8_000, effort: 'medium' },
    });
  });

  it('never lets the writer\'s model review what it wrote (US-0209: FR1.5)', () => {
    for (const kind of ['cold-review', 'source-review', 'weekly-review'] as const) {
      expect(CALL_KIND_LIMITS[kind].model).not.toBe(CALL_KIND_LIMITS.writer.model);
    }
  });

  it('sets effort medium for specialists and the writer, and low for translation (NFR7.3)', () => {
    expect(CALL_KIND_LIMITS.specialist.effort).toBe('medium');
    expect(CALL_KIND_LIMITS.writer.effort).toBe('medium');
    expect(CALL_KIND_LIMITS['writer-repair'].effort).toBe('medium');
    expect(CALL_KIND_LIMITS.translation.effort).toBe('low');
    expect(CALL_KIND_LIMITS['translation-repair'].effort).toBe('low');
  });

  it('cannot be changed at run time', () => {
    expect(Object.isFrozen(CALL_KIND_LIMITS)).toBe(true);
    expect(Object.isFrozen(CALL_KIND_LIMITS.writer)).toBe(true);
  });
});

describe('run constants', () => {
  it('sets the $4.00 ceiling in micro-dollars, the timeouts and three attempts', () => {
    expect(CEILING_MICROS).toBe(4_000_000);
    expect(WEEKLY_CEILING_MICROS).toBe(500_000);
    expect(CALL_TIMEOUT_MS).toBe(10 * 60 * 1000);
    expect(COUNT_TIMEOUT_MS).toBe(30 * 1000);
    expect(JOB_DEADLINE_MS).toBe(55 * 60 * 1000);
    expect(MAX_ATTEMPTS).toBe(3);
  });
});
