/**
 * @module supabase/functions/_shared/billing/status
 * @description The subscription statuses, the active rule and the status
 * messages (unit U6).
 *
 * {@link isActive} is the one rule for "may read members' content": U8's
 * access check and U7's alerts call it. A subscription is active when Stripe
 * reports `active`, `trialing` or `past_due` and the paid period has not
 * ended, so a cancelled-at-period-end subscription keeps access until that
 * date (AC8.7.3), a failed renewal keeps it until the period ends (time to
 * update the card), and a lapsed one has none.
 *
 * {@link statusMessage} names what the reader should know (AC8.8.1); the
 * interface turns the code into a translated message with a next step.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** The Stripe subscription statuses, as Stripe reports them. */
export const SUBSCRIPTION_STATUSES = [
  'incomplete',
  'incomplete_expired',
  'trialing',
  'active',
  'past_due',
  'canceled',
  'unpaid',
  'paused',
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/** What the active rule and the messages read from a subscription. */
export interface SubscriptionState {
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

export type StatusMessage = 'payment_failed' | 'subscription_ended' | 'cancels_on' | null;

const ACTIVE_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(['active', 'trialing', 'past_due']);
const PAYMENT_FAILED_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(['unpaid', 'incomplete']);

export function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return typeof value === 'string' && (SUBSCRIPTION_STATUSES as readonly string[]).includes(value);
}

/** True while the paid period runs (strictly before `currentPeriodEnd`) and Stripe still bills it. */
export function isActive(sub: Pick<SubscriptionState, 'status' | 'currentPeriodEnd'> | null, now: Date): boolean {
  if (!sub || !sub.currentPeriodEnd || !ACTIVE_STATUSES.has(sub.status)) return false;
  return now.getTime() < sub.currentPeriodEnd.getTime();
}

/**
 * - `payment_failed`: a renewal failed but access continues (`past_due`), or
 *   the first or every retried payment failed (`incomplete`, `unpaid`).
 * - `subscription_ended`: any other inactive subscription.
 * - `cancels_on`: active, and ends at the period end.
 * - `null`: active and renewing, or no subscription at all.
 */
export function statusMessage(sub: SubscriptionState | null, now: Date): StatusMessage {
  if (!sub) return null;
  if (isActive(sub, now)) {
    if (sub.status === 'past_due') return 'payment_failed';
    return sub.cancelAtPeriodEnd ? 'cancels_on' : null;
  }
  return PAYMENT_FAILED_STATUSES.has(sub.status) ? 'payment_failed' : 'subscription_ended';
}
