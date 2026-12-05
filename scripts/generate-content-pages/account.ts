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
 * out of the sitemap. Later units add the data download and account
 * deletion to the same page.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { SUBSCRIBE_PAGE_PATH, renderBillingPage, renderSubscribePage } from './subscribe.js';

/** Where the account page is written, relative to the site root. */
export const ACCOUNT_PAGE_PATH = 'account/index.html';

/** The page content between the frame's header and footer. */
export function renderAccountBody(): string {
  return `    <div class="rm-page rm-billing" id="billing-account">
      <h1 data-i18n="billing.account.title">Your account</h1>
      <section class="rm-billing-section" aria-labelledby="billing-plan-title">
        <h2 id="billing-plan-title" data-i18n="billing.account.planTitle">Your plan</h2>
        <p class="rm-billing-help" data-rm-billing-loading data-i18n="billing.account.loading">Loading your plan…</p>
        <div class="rm-billing-notice" data-rm-billing-notice role="status" aria-live="polite" hidden></div>
        <dl class="rm-billing-details" data-rm-billing-plan-details hidden>
          <div><dt data-i18n="billing.account.plan">Plan</dt><dd data-rm-billing-plan-name></dd></div>
          <div><dt data-rm-billing-date-label></dt><dd data-rm-billing-date></dd></div>
        </dl>
        <button type="button" class="rm-button" data-rm-billing-portal hidden data-i18n="billing.account.manage">Change or cancel plan</button>
        <p class="rm-billing-help" data-rm-billing-portal-help hidden data-i18n="billing.account.manageHelp">You change or cancel your plan on the payment provider's page, then come back here.</p>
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
