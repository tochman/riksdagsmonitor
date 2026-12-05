/**
 * @module Billing/Account
 * @description The plan section of the account page (unit U6, US8.7,
 * US8.8):
 *  - shows the plan and its renewal date (AC8.7.1), or its end date and
 *    "you keep access until then" when it is cancelling (AC8.7.3);
 *  - names a failed payment or an ended subscription, each with a next
 *    step (AC8.8.1);
 *  - "Change or cancel plan" opens Stripe's Customer Portal (AC8.7.2);
 *  - signed out, it asks the person to sign in; without a subscription it
 *    links to the plans; when the status does not answer, it says so.
 *
 * Loaded lazily by `src/browser/main.ts` into `#billing-account`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { logger } from '../shared/logger.js';
import {
  ACCOUNT_PATH,
  PORTAL_ENDPOINT,
  SUBSCRIBE_PATH,
  defaultFetch,
  defaultNavigate,
  fetchStatus,
  formatDate,
  hideNotice,
  isAllowedRedirect,
  postForRedirect,
  showNotice,
  signInHref,
  type BillingFetch,
  type StatusView,
} from './api.js';

export interface AccountOptions {
  readonly fetchFn?: BillingFetch;
  readonly navigate?: (url: string) => void;
  readonly language?: string;
  readonly origin?: string;
  readonly root?: ParentNode;
}

interface Elements {
  readonly loading: HTMLElement;
  readonly notice: HTMLElement;
  readonly details: HTMLElement;
  readonly planName: HTMLElement;
  readonly dateLabel: HTMLElement;
  readonly date: HTMLElement;
  readonly portal: HTMLButtonElement;
  readonly portalHelp: HTMLElement | null;
}

function findElements(root: ParentNode): Elements | null {
  const loading = root.querySelector<HTMLElement>('[data-rm-billing-loading]');
  const notice = root.querySelector<HTMLElement>('[data-rm-billing-notice]');
  const details = root.querySelector<HTMLElement>('[data-rm-billing-plan-details]');
  const planName = root.querySelector<HTMLElement>('[data-rm-billing-plan-name]');
  const dateLabel = root.querySelector<HTMLElement>('[data-rm-billing-date-label]');
  const date = root.querySelector<HTMLElement>('[data-rm-billing-date]');
  const portal = root.querySelector<HTMLButtonElement>('[data-rm-billing-portal]');
  if (!loading || !notice || !details || !planName || !dateLabel || !date || !portal) return null;
  const portalHelp = root.querySelector<HTMLElement>('[data-rm-billing-portal-help]');
  return { loading, notice, details, planName, dateLabel, date, portal, portalHelp };
}

function setPortalVisible(els: Elements, visible: boolean): void {
  els.portal.hidden = !visible;
  if (els.portalHelp) els.portalHelp.hidden = !visible;
}

type SignedIn = Extract<StatusView, { kind: 'signed_in' }>;

/** The label for the date: renews, ends, or ended. */
function dateLabelKey(status: SignedIn): string {
  if (!status.active) return 'billing.account.endedOn';
  return status.cancelAtPeriodEnd ? 'billing.account.endsOn' : 'billing.account.renewsOn';
}

function renderPlan(els: Elements, status: SignedIn, language: string): void {
  if (!status.plan) {
    showNotice(els.notice, 'info', t('billing.account.noPlan'), { href: SUBSCRIBE_PATH, labelKey: 'billing.links.plans' });
    return;
  }
  els.planName.textContent = t(`billing.plans.${status.plan}`);
  const formatted = status.currentPeriodEnd ? formatDate(status.currentPeriodEnd, language) : '';
  els.dateLabel.textContent = formatted ? t(dateLabelKey(status)) : '';
  els.date.textContent = formatted;
  els.details.hidden = false;

  switch (status.message) {
    case 'payment_failed':
      showNotice(els.notice, 'error', t('billing.notice.paymentFailed'));
      break;
    case 'cancels_on':
      showNotice(els.notice, 'info', t('billing.notice.cancelsOn', { date: formatted, interpolation: { escapeValue: false } }));
      break;
    case 'subscription_ended':
      showNotice(els.notice, 'info', t('billing.notice.subscriptionEnded'), { href: SUBSCRIBE_PATH, labelKey: 'billing.links.plans' });
      break;
    default:
      hideNotice(els.notice);
  }
  // An ended subscription is started again from the plans, not changed.
  setPortalVisible(els, status.active || status.message === 'payment_failed');
}

async function openPortal(els: Elements, fetchFn: BillingFetch, navigate: (url: string) => void, origin: string): Promise<void> {
  els.portal.disabled = true;
  els.portal.setAttribute('aria-busy', 'true');
  const result = await postForRedirect(fetchFn, PORTAL_ENDPOINT, {});
  if (result.ok && isAllowedRedirect(result.url, origin)) {
    navigate(result.url);
    return;
  }
  if (result.ok) logger.warn('billing: refused a portal address that is not Stripe or this site');
  els.portal.disabled = false;
  els.portal.removeAttribute('aria-busy');
  if (!result.ok && result.status === 401) {
    showNotice(els.notice, 'info', t('billing.account.signedOut'), { href: signInHref(ACCOUNT_PATH), labelKey: 'billing.links.signIn' });
    return;
  }
  showNotice(els.notice, 'error', t('billing.account.portalUnavailable'));
}

/** Set up the plan section of the account page. Does nothing when it is not on the page. */
export async function initAccount(options: AccountOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const els = findElements(root);
  if (!els) return;
  const fetchFn = options.fetchFn ?? defaultFetch;
  const navigate = options.navigate ?? defaultNavigate;
  const language = options.language ?? currentLanguage();
  const origin = options.origin ?? window.location.origin;

  hideNotice(els.notice);
  els.details.hidden = true;
  setPortalVisible(els, false);

  const status = await fetchStatus(fetchFn);
  els.loading.hidden = true;
  if (status.kind === 'unavailable') {
    showNotice(els.notice, 'error', t('billing.account.unavailable'));
    return;
  }
  if (status.kind === 'signed_out') {
    showNotice(els.notice, 'info', t('billing.account.signedOut'), { href: signInHref(ACCOUNT_PATH), labelKey: 'billing.links.signIn' });
    return;
  }
  renderPlan(els, status, language);
  els.portal.addEventListener('click', () => void openPortal(els, fetchFn, navigate, origin));
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initAccount();
}
