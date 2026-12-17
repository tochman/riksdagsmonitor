/**
 * @module tests/newsroom/claude/prices.contract
 * @description Contract between the shipped price file and the call limits
 * (U1 NFR1.3, BR2.8, BR1.5): every model in use is priced and the article
 * worst case fits the $4.00 ceiling. Fails on a pull request that lowers a
 * price or raises a limit past the ceiling.
 */

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CALL_KIND_LIMITS, CEILING_MICROS, WEEKLY_CEILING_MICROS } from '../../../scripts/newsroom/claude/limits.js';
import {
  PRICE_FILE,
  actualCostMicros,
  articleWorstCaseMicros,
  kindWorstCaseMicros,
  loadPriceTable,
  microsToUsd,
} from '../../../scripts/newsroom/claude/prices.js';
import { makeRunDir, removeRunDir, writeJson } from '../helpers.js';

describe('shipped prices.json', () => {
  const prices = loadPriceTable();

  it('is the file next to limits.ts', () => {
    expect(path.basename(PRICE_FILE)).toBe('prices.json');
    expect(fs.existsSync(PRICE_FILE)).toBe(true);
  });

  it('prices every model used by a call kind', () => {
    for (const limit of Object.values(CALL_KIND_LIMITS)) {
      expect(prices.models[limit.model], limit.model).toBeDefined();
    }
  });

  it('gives each kind its worked worst case', () => {
    expect(kindWorstCaseMicros('specialist', prices)).toBe(150_000);
    expect(kindWorstCaseMicros('writer', prices)).toBe(520_000);
    expect(kindWorstCaseMicros('writer-repair', prices)).toBe(620_000);
    expect(kindWorstCaseMicros('translation', prices)).toBe(245_000);
    expect(kindWorstCaseMicros('translation-repair', prices)).toBe(300_000);
    expect(kindWorstCaseMicros('cold-review', prices)).toBe(105_000);
    expect(kindWorstCaseMicros('source-review', prices)).toBe(255_000);
    expect(kindWorstCaseMicros('correction', prices)).toBe(460_000);
    expect(kindWorstCaseMicros('weekly-review', prices)).toBe(480_000);
  });

  it('puts an article with 5 specialists, both reviews and the correction at exactly $3.255', () => {
    expect(articleWorstCaseMicros(5, prices)).toBe(3_255_000);
    expect(microsToUsd(articleWorstCaseMicros(5, prices))).toBe(3.255);
  });

  it('puts an election article with 6 specialists, both reviews and the correction at exactly $3.405', () => {
    expect(articleWorstCaseMicros(6, prices)).toBe(3_405_000);
  });

  it('keeps both article worst cases at or under $3.41, and under the $4.00 ceiling (US-0209: NFR1)', () => {
    expect(articleWorstCaseMicros(5, prices)).toBeLessThanOrEqual(3_410_000);
    expect(articleWorstCaseMicros(6, prices)).toBeLessThanOrEqual(3_410_000);
    expect(articleWorstCaseMicros(6, prices)).toBeLessThanOrEqual(CEILING_MICROS);
  });

  it('keeps the weekly review under its own ceiling of $0.50 (US-0209: NFR2)', () => {
    expect(kindWorstCaseMicros('weekly-review', prices)).toBeLessThanOrEqual(WEEKLY_CEILING_MICROS);
  });
});

describe('loadPriceTable', () => {
  let dir: string;

  beforeEach(() => {
    dir = makeRunDir();
  });

  afterEach(() => {
    removeRunDir(dir);
  });

  it('fails before any call when a model in use has no price, naming it (BR2.8)', () => {
    writeJson(dir, 'prices.json', {
      currency: 'USD',
      checkedOn: '2026-12-14',
      models: { 'claude-sonnet-5-5': { inputPerMTok: 2, outputPerMTok: 10, cacheWritePerMTok: 2.5, cacheReadPerMTok: 0.1 } },
    });
    expect(() => loadPriceTable(path.join(dir, 'prices.json'))).toThrow(/claude-opus-5-5/);
  });

  it('refuses to price a model it has no price for', () => {
    const usage = { inputTokens: 1, outputTokens: 1, cacheWriteTokens: 0, cacheReadTokens: 0 };
    expect(() => actualCostMicros('claude-unpriced', usage, loadPriceTable())).toThrow(/No price for model claude-unpriced/);
  });

  it('fails when the file is missing or not JSON', () => {
    expect(() => loadPriceTable(path.join(dir, 'none.json'))).toThrow(/cannot read/);
    fs.writeFileSync(path.join(dir, 'bad.json'), '{');
    expect(() => loadPriceTable(path.join(dir, 'bad.json'))).toThrow(/not JSON/);
  });
});
