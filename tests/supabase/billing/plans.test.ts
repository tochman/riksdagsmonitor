/**
 * @module tests/supabase/billing/plans
 * @description Unit tests for the plans constant (unit U6, AC8.1.1): €9 a
 * month and €90 a year, unknown plans rejected, and the same prices where
 * they are written elsewhere (the homepage text and the Stripe prices the
 * maintainer records in the unit's `code-summary.md`).
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { PLANS, PLAN_IDS, isPlanId, parsePlanId } from '../../../supabase/functions/_shared/billing/plans.js';
import en from '../../../src/browser/i18n/locales/en.json';

const CODE_SUMMARY = resolve(
  process.cwd(),
  'aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u6-billing/code-generation/code-summary.md',
);

describe('PLANS', () => {
  it('offers €9 a month and €90 a year', () => {
    expect(PLAN_IDS).toEqual(['monthly', 'yearly']);
    expect(PLANS.monthly).toEqual({ id: 'monthly', interval: 'month', priceEur: 9 });
    expect(PLANS.yearly).toEqual({ id: 'yearly', interval: 'year', priceEur: 90 });
  });

  it('rejects unknown plans', () => {
    expect(parsePlanId('monthly')).toBe('monthly');
    expect(parsePlanId('yearly')).toBe('yearly');
    for (const value of ['weekly', 'Monthly', '', null, undefined, 9, { id: 'monthly' }]) {
      expect(parsePlanId(value)).toBeNull();
      expect(isPlanId(value)).toBe(false);
    }
  });

  it('matches the homepage price and, once recorded, the Stripe prices in code-summary.md', () => {
    expect(en.home.subscribe.price).toContain(`€${PLANS.monthly.priceEur}`);
    if (!existsSync(CODE_SUMMARY)) return;
    // Written in Step 19; the Stripe dashboard prices must be the same amounts.
    const summary = readFileSync(CODE_SUMMARY, 'utf8');
    expect(summary).toMatch(new RegExp(`monthly[^\\n]*€${PLANS.monthly.priceEur}\\b`, 'i'));
    expect(summary).toMatch(new RegExp(`yearly[^\\n]*€${PLANS.yearly.priceEur}\\b`, 'i'));
  });
});
