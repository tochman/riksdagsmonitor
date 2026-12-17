/**
 * @module scripts/newsroom/claude/prices
 * @description Reads the price file and does the newsroom's cost arithmetic
 * in integer micro-dollars (BR1.2, BR1.3, BR1.5, BR2.8, NFR1.4). Prices are
 * scaled to integers before multiplying, so sums never drift with floating
 * point; every partial micro-dollar is rounded up, the safe side.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkPriceTable } from '../run-log/guards.js';
import type { CallKind, ModelPrice, PriceTable } from '../shared/types.js';
import { CALL_KIND_LIMITS } from './limits.js';

/** The shipped price file, next to this module. */
export const PRICE_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'prices.json');

/** Prices are kept to four decimals per million tokens. */
const PRICE_SCALE = 10_000;

/** Token counts of one call, as the API reports them. */
export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
}

/**
 * Reads and checks the price file; fails, naming the field, when a model in
 * use has no price (BR2.8).
 */
export function loadPriceTable(file: string = PRICE_FILE): PriceTable {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`Price file: cannot read ${path.basename(file)}`, { cause: error });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`Price file: ${path.basename(file)} is not JSON`, { cause: error });
  }
  const usedModels = [...new Set(Object.values(CALL_KIND_LIMITS).map((limit) => limit.model))];
  const result = checkPriceTable(parsed, usedModels);
  if (!result.ok) throw new Error(`Price file: invalid or missing ${result.field}`);
  return result.value;
}

/** Converts micro-dollars to dollars. */
export function microsToUsd(micros: number): number {
  return micros / 1_000_000;
}

/** Sums tokens × price in micro-dollars, rounding a partial micro-dollar up. */
function costOf(parts: ReadonlyArray<readonly [number, number]>): number {
  const scaled = parts.reduce((sum, [tokens, perMTok]) => sum + tokens * Math.round(perMTok * PRICE_SCALE), 0);
  return Math.ceil(scaled / PRICE_SCALE);
}

function priceOf(model: string, prices: PriceTable): ModelPrice {
  const price = prices.models[model];
  if (price === undefined) throw new Error(`No price for model ${model}`);
  return price;
}

/** The counted input with its 5% safety margin, rounded up (NFR1.4). */
export function marginedInput(countedInput: number): number {
  return Math.ceil((countedInput * 105) / 100);
}

/**
 * The reservation of one call: the margined input at the cache-write price
 * plus the kind's max_tokens at the output price (BR1.2).
 */
export function reservationMicros(kind: CallKind, margined: number, prices: PriceTable): number {
  const limit = CALL_KIND_LIMITS[kind];
  const price = priceOf(limit.model, prices);
  return costOf([[margined, price.cacheWritePerMTok], [limit.maxOutputTokens, price.outputPerMTok]]);
}

/** The worst case of one call kind: its whole input cap and max_tokens. */
export function kindWorstCaseMicros(kind: CallKind, prices: PriceTable): number {
  return reservationMicros(kind, CALL_KIND_LIMITS[kind].maxInputTokens, prices);
}

/**
 * The worst case of one article: its specialists plus the writer, the writer
 * repair, the translation, the translation repair, both reviews and the
 * writer's correction after them (BR1.5).
 */
export function articleWorstCaseMicros(specialistCount: number, prices: PriceTable): number {
  const fixedKinds: CallKind[] = ['writer', 'writer-repair', 'translation', 'translation-repair', 'cold-review', 'source-review', 'correction'];
  return specialistCount * kindWorstCaseMicros('specialist', prices)
    + fixedKinds.reduce((sum, kind) => sum + kindWorstCaseMicros(kind, prices), 0);
}

/** The actual cost of a call from its reported usage (BR1.3). */
export function actualCostMicros(model: string, usage: TokenUsage, prices: PriceTable): number {
  const price = priceOf(model, prices);
  return costOf([
    [usage.inputTokens, price.inputPerMTok],
    [usage.outputTokens, price.outputPerMTok],
    [usage.cacheWriteTokens, price.cacheWritePerMTok],
    [usage.cacheReadTokens, price.cacheReadPerMTok],
  ]);
}
