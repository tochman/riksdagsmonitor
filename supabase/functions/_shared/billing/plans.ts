/**
 * @module supabase/functions/_shared/billing/plans
 * @description The subscription plans (unit U6, AC8.1.1): €9 a month and
 * €90 a year. This is the one place the prices are written: the Subscribe
 * page generator prints them from here, and a parity test checks the
 * homepage text and the Stripe prices recorded in the unit's
 * `code-summary.md` against it. The Stripe price ids themselves are
 * secrets (`STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`), never in code.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export const PLAN_IDS = ['monthly', 'yearly'] as const;

export type PlanId = (typeof PLAN_IDS)[number];

export interface Plan {
  readonly id: PlanId;
  readonly interval: 'month' | 'year';
  /** The price in whole euros, tax added by Stripe Tax where it applies. */
  readonly priceEur: number;
}

export const PLANS: Readonly<Record<PlanId, Plan>> = {
  monthly: { id: 'monthly', interval: 'month', priceEur: 9 },
  yearly: { id: 'yearly', interval: 'year', priceEur: 90 },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && (PLAN_IDS as readonly string[]).includes(value);
}

/** The plan id, or `null` for anything that is not exactly one. */
export function parsePlanId(value: unknown): PlanId | null {
  return isPlanId(value) ? value : null;
}
