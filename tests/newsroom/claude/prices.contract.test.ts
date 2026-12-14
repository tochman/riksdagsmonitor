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

import { CALL_KIND_LIMITS, CEILING_MICROS } from '../../../scripts/newsroom/claude/limits.js';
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
    expect(kindWorstCaseMicros('specialist', prices)).toBe(135_000);
    expect(kindWorstCaseMicros('writer', prices)).toBe(520_000);
    expect(kindWorstCaseMicros('writer-repair', prices)).toBe(620_000);
    expect(kindWorstCaseMicros('translation', prices)).toBe(245_000);
    expect(kindWorstCaseMicros('translation-repair', prices)).toBe(300_000);
  });

  it('puts an article with 5 specialists at exactly $2.36', () => {
    expect(articleWorstCaseMicros(5, prices)).toBe(2_360_000);
    expect(microsToUsd(articleWorstCaseMicros(5, prices))).toBe(2.36);
  });

  it('puts an election article with 6 specialists at exactly $2.495 ($2.50 rounded to the cent)', () => {
    expect(articleWorstCaseMicros(6, prices)).toBe(2_495_000);
    expect(microsToUsd(articleWorstCaseMicros(6, prices)).toFixed(2)).toBe('2.50');
  });

  it('keeps both article worst cases at or under the $4.00 ceiling', () => {
    expect(articleWorstCaseMicros(5, prices)).toBeLessThanOrEqual(CEILING_MICROS);
    expect(articleWorstCaseMicros(6, prices)).toBeLessThanOrEqual(CEILING_MICROS);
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
