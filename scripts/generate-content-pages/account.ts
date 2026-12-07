/**
 * @module Infrastructure/GenerateContentPages/Account
 * @description The account page (`account/index.html`, unit U6, US8.7): the
 * plan section, showing the signed-in member's plan, its renewal or end
 * date and any message about it (AC8.7.1, AC8.7.3, AC8.8.1), and the
 * "Change or cancel plan" button that opens Stripe's Customer Portal
 * (AC8.7.2). One page in the 14 interface languages, with `billing.*`
 * `data-i18n` keys; `src/browser/billing/account.ts` fills it in.
 *
 * The page is personal, so it is kept out of search engines (`noindex`) and
 * out of the sitemap. Unit U8 adds the "Your data" section: the data
 * download (AC8.10.3) and account deletion with a typed confirmation in a
 * dialog (AC8.10.4), filled in by `initAccountPrivacy`. The generator
 * writes the members' area and the sign-in page too ({@link generateBillingPages}).
 *
 * Direction A (US-0405 U7, AC1.9.3, `A-Account`, `A-Account-States`):
 * ruled sections (`.rm-account`, a 4 px ink rule over the first), square
 * panels, the shared info and error notices, and the delete confirmation
 * under an error rule with the Delete button in the error colours.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { SUBSCRIBE_PAGE_PATH, noticeBox, renderBillingPage, renderSubscribePage } from './subscribe.js';

/** Where the account page is written, relative to the site root. */
export const ACCOUNT_PAGE_PATH = 'account/index.html';

/** The page content between the frame's header and footer. */
export function renderAccountBody(): string {
  return `    <div class="rm-page rm-billing rm-account" id="billing-account">
      <h1 data-i18n="billing.account.title">Your account</h1>
      <section class="rm-billing-section" aria-labelledby="billing-plan-title" data-rm-billing-plan-section>
        <h2 id="billing-plan-title" data-i18n="billing.account.planTitle">Your plan</h2>
        <p class="rm-billing-help" data-rm-billing-loading data-i18n="billing.account.loading">Loading your plan…</p>
        ${noticeBox('data-rm-billing-notice')}
        <dl class="rm-billing-details" data-rm-billing-plan-details hidden>
          <div><dt data-i18n="billing.account.plan">Plan</dt><dd data-rm-billing-plan-name></dd></div>
          <div><dt data-rm-billing-date-label></dt><dd data-rm-billing-date></dd></div>
        </dl>
        <button type="button" class="rm-button" data-rm-billing-portal hidden data-testid="account-portal-button" data-i18n="billing.account.manage">Change or cancel plan</button>
        <p class="rm-billing-help" data-rm-billing-portal-help hidden data-i18n="billing.account.manageHelp">You change or cancel your plan on the payment provider's page, then come back here.</p>
      </section>
      <section class="rm-billing-section" aria-labelledby="privacy-account-title">
        <h2 id="privacy-account-title" data-i18n="privacy.account.title">Your data</h2>
        ${noticeBox('data-rm-privacy-notice', { focusable: true })}
        <div class="rm-billing-privacy" data-rm-privacy-controls>
          <p class="rm-billing-help" data-i18n="privacy.account.downloadHelp">Download everything we store about you as one file.</p>
          <button type="button" class="rm-button rm-button--secondary" data-rm-privacy-download data-testid="account-download-button" data-i18n="privacy.account.download">Download my data</button>
          <p class="rm-billing-help" data-i18n="privacy.account.deleteHelp">Deleting your account cancels your subscription at once and removes your saved searches and alerts. It cannot be undone.</p>
          <button type="button" class="rm-button rm-button--secondary rm-button--danger-outline" data-rm-privacy-delete data-testid="account-delete-button" data-i18n="privacy.account.delete">Delete my account</button>
        </div>
        <dialog class="rm-billing-dialog" data-rm-privacy-dialog aria-labelledby="privacy-dialog-title" aria-describedby="privacy-dialog-help">
          <form method="dialog" class="rm-billing-form">
            <h2 id="privacy-dialog-title" data-i18n="privacy.account.dialogTitle">Delete your account?</h2>
            <p id="privacy-dialog-help" data-i18n="privacy.account.dialogHelp">This cancels your subscription now and deletes your account, saved searches and alerts. Type DELETE to confirm.</p>
            <div class="rm-billing-field">
              <label for="privacy-confirm" data-i18n="privacy.account.confirmLabel">Type DELETE</label>
              <input id="privacy-confirm" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" data-rm-privacy-confirm-input>
            </div>
            <div class="rm-billing-actions">
              <button type="button" class="rm-button rm-button--danger" data-rm-privacy-confirm disabled data-testid="account-confirm-button" data-i18n="privacy.account.confirm">Delete my account</button>
              <button type="button" class="rm-button rm-button--secondary" data-rm-privacy-cancel data-testid="account-cancel-button" data-i18n="privacy.account.cancel">Cancel</button>
            </div>
          </form>
        </dialog>
      </section>
    </div>`;
}

/** The whole account page. */
export function renderAccountPage(): string {
  return renderBillingPage({
    title: 'Your account',
    description: 'Your Riksdagsmonitor plan, its renewal date, and where to change or cancel it.',
    canonicalPath: ACCOUNT_PAGE_PATH,
  }, renderAccountBody(), { noindex: true });
}

/** Write `subscribe/index.html` and `account/index.html` under `outDir`; returns the paths written. */
export function generateBillingPages(outDir: string): string[] {
  const pages: ReadonlyArray<readonly [string, string]> = [
    [SUBSCRIBE_PAGE_PATH, renderSubscribePage()],
    [ACCOUNT_PAGE_PATH, renderAccountPage()],
  ];
  return pages.map(([path, html]) => {
    const file = join(outDir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    return file;
  });
}
