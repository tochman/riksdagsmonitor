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
 * And the privacy section (unit U8, US8.10), {@link initAccountPrivacy}:
 *  - "Download my data" fetches `/api/account-export` and saves it as
 *    `riksdagsmonitor-data.json` (AC8.10.3);
 *  - "Delete my account" opens a native modal `<dialog>` (focus stays in
 *    it; Escape or Cancel closes it) where the reader types DELETE before
 *    the confirm button works; it posts `{ "confirm": "DELETE" }` to
 *    `/api/account-delete` and then says the account is deleted, with a
 *    link to the homepage (AC8.10.4).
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

export const EXPORT_ENDPOINT = '/api/account-export';
export const DELETE_ENDPOINT = '/api/account-delete';
export const EXPORT_FILENAME = 'riksdagsmonitor-data.json';
/** The word the reader types to confirm deletion; the server checks it too. */
export const DELETE_CONFIRMATION = 'DELETE';

export interface AccountPrivacyOptions {
  readonly fetchFn?: BillingFetch;
  /** Saves a downloaded file; defaults to a temporary link with `download`. */
  readonly saveFile?: (blob: Blob, name: string) => void;
  readonly root?: ParentNode;
}

/** Save `blob` as `name` through a temporary object URL. */
export function defaultSaveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

interface PrivacyElements {
  readonly controls: HTMLElement;
  readonly notice: HTMLElement;
  readonly download: HTMLButtonElement;
  readonly remove: HTMLButtonElement;
  readonly dialog: HTMLDialogElement;
  readonly input: HTMLInputElement;
  readonly confirm: HTMLButtonElement;
  readonly cancel: HTMLButtonElement;
}

function findPrivacyElements(root: ParentNode): PrivacyElements | null {
  const controls = root.querySelector<HTMLElement>('[data-rm-privacy-controls]');
  const notice = root.querySelector<HTMLElement>('[data-rm-privacy-notice]');
  const download = root.querySelector<HTMLButtonElement>('[data-rm-privacy-download]');
  const remove = root.querySelector<HTMLButtonElement>('[data-rm-privacy-delete]');
  const dialog = root.querySelector<HTMLDialogElement>('[data-rm-privacy-dialog]');
  const input = root.querySelector<HTMLInputElement>('[data-rm-privacy-confirm-input]');
  const confirm = root.querySelector<HTMLButtonElement>('[data-rm-privacy-confirm]');
  const cancel = root.querySelector<HTMLButtonElement>('[data-rm-privacy-cancel]');
  if (!controls || !notice || !download || !remove || !dialog || !input || !confirm || !cancel) return null;
  return { controls, notice, download, remove, dialog, input, confirm, cancel };
}

/** `fetchFn`, with a network failure reported as `null` instead of thrown. */
async function fetchOrNull(fetchFn: BillingFetch, url: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetchFn(url, init);
  } catch {
    return null;
  }
}

function signedOutNotice(notice: HTMLElement): void {
  showNotice(notice, 'info', t('billing.account.signedOut'), { href: signInHref(ACCOUNT_PATH), labelKey: 'billing.links.signIn' });
}

async function downloadData(els: PrivacyElements, fetchFn: BillingFetch, saveFile: (blob: Blob, name: string) => void): Promise<void> {
  els.download.disabled = true;
  els.download.setAttribute('aria-busy', 'true');
  hideNotice(els.notice);
  const response = await fetchOrNull(fetchFn, EXPORT_ENDPOINT, { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } });
  els.download.disabled = false;
  els.download.removeAttribute('aria-busy');
  if (response?.status === 401) {
    signedOutNotice(els.notice);
    return;
  }
  if (!response?.ok) {
    showNotice(els.notice, 'error', t('privacy.account.downloadFailed'));
    return;
  }
  saveFile(await response.blob(), EXPORT_FILENAME);
  showNotice(els.notice, 'info', t('privacy.account.downloaded'));
}

function openDialog(els: PrivacyElements): void {
  els.input.value = '';
  els.confirm.disabled = true;
  if (typeof els.dialog.showModal === 'function') els.dialog.showModal();
  else els.dialog.setAttribute('open', '');
  els.input.focus();
}

function closeDialog(els: PrivacyElements): void {
  if (typeof els.dialog.close === 'function') els.dialog.close();
  els.dialog.removeAttribute('open');
}

async function deleteAccountNow(els: PrivacyElements, fetchFn: BillingFetch): Promise<void> {
  if (els.input.value !== DELETE_CONFIRMATION) return;
  els.confirm.disabled = true;
  els.confirm.setAttribute('aria-busy', 'true');
  const response = await fetchOrNull(fetchFn, DELETE_ENDPOINT, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ confirm: DELETE_CONFIRMATION }),
  });
  els.confirm.removeAttribute('aria-busy');
  closeDialog(els);
  if (response?.ok) {
    els.controls.hidden = true;
    document.querySelector<HTMLElement>('[data-rm-billing-plan-section]')?.setAttribute('hidden', '');
    showNotice(els.notice, 'info', t('privacy.account.deleted'), { href: '/', labelKey: 'privacy.account.home' });
    els.notice.focus();
    return;
  }
  if (response?.status === 401) {
    signedOutNotice(els.notice);
    return;
  }
  showNotice(els.notice, 'error', t('privacy.account.deleteFailed'));
  els.remove.focus();
}

/** Set up the privacy section of the account page. Does nothing when it is not on the page. */
export function initAccountPrivacy(options: AccountPrivacyOptions = {}): void {
  const els = findPrivacyElements(options.root ?? document);
  if (!els) return;
  const fetchFn = options.fetchFn ?? defaultFetch;
  const saveFile = options.saveFile ?? defaultSaveFile;
  hideNotice(els.notice);
  els.download.addEventListener('click', () => void downloadData(els, fetchFn, saveFile));
  els.remove.addEventListener('click', () => openDialog(els));
  els.cancel.addEventListener('click', () => {
    closeDialog(els);
    els.remove.focus();
  });
  els.input.addEventListener('input', () => {
    els.confirm.disabled = els.input.value !== DELETE_CONFIRMATION;
  });
  els.dialog.addEventListener('submit', (event) => event.preventDefault());
  els.confirm.addEventListener('click', () => void deleteAccountNow(els, fetchFn));
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  initAccountPrivacy();
  await initAccount();
}
