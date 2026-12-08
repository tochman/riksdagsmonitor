/**
 * @module Infrastructure/GenerateContentPages/Subscribe
 * @description The Subscribe page (`subscribe/index.html`, unit U6, US8.1,
 * AC8.1.1): what free readers get and what subscribers add, the two plans
 * with their prices, and the form that starts a Stripe Checkout. One page
 * in the 14 interface languages: every label carries a `billing.*`
 * `data-i18n` key, and the English text written here is the fallback.
 *
 * The prices come from {@link PLANS}, the one place they are written. The
 * page loads `src/browser/main.ts` instead of the frame's i18n entry, so the
 * main entry can lazy-load `src/browser/billing/subscribe.ts` into
 * `#billing-subscribe`. The language head script and the hreflang
 * alternates are added by {@link prepareUiPage}, as for the other
 * browser-translated pages.
 *
 * Direction A (US-0405 U7, AC1.9.1, FR2.4): the plan choice and the form
 * come first, then the compare table as a ruled `.rm-table` whose cells
 * carry `data-label` for the stacked phone rows. Continue uses the
 * Subscribe colours (`.rm-button--subscribe`), so the dark theme gives
 * #8fb0ff with #15191f text like the frame's Subscribe link. The copy
 * names the interactive subscriber dashboards and never claims exclusive
 * or private data (ADR-002).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { prepareUiPage } from '../i18n-static-pages.js';
import { renderChromedPage } from '../render-lib/chrome.js';
import type { ChromeOptions } from '../render-lib/chrome.js';
import { PLANS, type PlanId } from '../../supabase/functions/_shared/billing/plans.js';

/** Where the Subscribe page is written, relative to the site root. */
export const SUBSCRIBE_PAGE_PATH = 'subscribe/index.html';

/** The script tag the frame writes, and the one billing pages load instead. */
const FRAME_ENTRY_TAG = '<script type="module" src="/src/browser/i18n-entry.ts"></script>';
const MAIN_ENTRY_TAG = '<script type="module" src="/src/browser/main.ts"></script>';

/** One row of the comparison: the feature's key and whether free readers get it. */
interface FeatureRow {
  readonly key: string;
  readonly english: string;
  readonly free: boolean;
}

/** The comparison of free and subscriber features (AC8.1.1). */
export const FEATURE_ROWS: readonly FeatureRow[] = [
  { key: 'news', english: 'News and analysis', free: true },
  { key: 'dashboards', english: 'The free dashboards', free: true },
  { key: 'subscriberDashboards', english: 'The interactive subscriber dashboards', free: false },
  { key: 'openData', english: 'Open data downloads', free: true },
  { key: 'learn', english: 'Lessons in Learn', free: true },
  { key: 'briefing', english: 'Weekly briefing by email', free: false },
  { key: 'histories', english: 'Every member\'s full voting history', free: false },
  { key: 'forecasts', english: 'Committee forecasts', free: false },
  { key: 'alerts', english: 'Saved searches with email alerts', free: false },
];

/**
 * An empty notice box with its script hook (`data-rm-…-notice`). The
 * browser's `showNotice` fills it and sets its tone and role; the class
 * picks the shared info and error notice styles.
 */
export function noticeBox(hook: string, opts: { readonly className?: string; readonly focusable?: boolean } = {}): string {
  const className = opts.className ?? 'rm-billing-notice';
  return `<div class="${className}" ${hook} role="status" aria-live="polite"${opts.focusable ? ' tabindex="-1"' : ''} hidden></div>`;
}

/** A price in whole euros as English text, for example `€9`. */
export function formatEuro(amount: number): string {
  return `€${amount}`;
}

/** The compare table's two plan columns: their header key and English text. */
const PLAN_COLUMNS = [
  { key: 'billing.compare.free', english: 'Free' },
  { key: 'billing.compare.subscriber', english: 'Subscriber' },
] as const;

/**
 * One compare cell. `data-label` repeats the column header, so the ruled
 * `.rm-table` can show it beside the value when rows stack on phones; the
 * i18n attribute hook keeps it in the interface language.
 */
function cell(included: boolean, column: (typeof PLAN_COLUMNS)[number]): string {
  const label = `data-label="${column.english}" data-i18n-attr="data-label:${column.key}"`;
  return included
    ? `<td ${label}><span aria-hidden="true">✓</span><span class="rm-visually-hidden" data-i18n="billing.compare.included">Included</span></td>`
    : `<td ${label}><span aria-hidden="true">–</span><span class="rm-visually-hidden" data-i18n="billing.compare.notIncluded">Not included</span></td>`;
}

function planOption(id: PlanId, checked: boolean): string {
  const plan = PLANS[id];
  const name = id === 'monthly' ? 'Monthly' : 'Yearly';
  const priceKey = plan.interval === 'month' ? 'perMonth' : 'perYear';
  const priceText = `${formatEuro(plan.priceEur)} a ${plan.interval}`;
  const note = id === 'yearly'
    ? '\n              <span class="rm-billing-plan-note" data-i18n="billing.plans.yearlyNote">Two months free compared with paying monthly.</span>'
    : '';
  return `          <label class="rm-billing-plan">
            <input type="radio" name="plan" value="${id}"${checked ? ' checked' : ''} data-testid="subscribe-plan-${id}">
            <span class="rm-billing-plan-text">
              <span class="rm-billing-plan-name" data-i18n="billing.plans.${id}">${name}</span>
              <span class="rm-billing-price" data-rm-billing-price="${id}" data-rm-price-eur="${plan.priceEur}" data-rm-price-key="billing.plans.${priceKey}">${escapeHtml(priceText)}</span>${note}
            </span>
          </label>`;
}

/** The page content between the frame's header and footer. */
export function renderSubscribeBody(): string {
  const [free, subscriber] = PLAN_COLUMNS;
  const rows = FEATURE_ROWS.map((row) => `            <tr><th scope="row" data-i18n="billing.compare.rows.${row.key}">${escapeHtml(row.english)}</th>${cell(row.free, free)}${cell(true, subscriber)}</tr>`).join('\n');
  return `    <div class="rm-page rm-billing" id="billing-subscribe">
      <h1 data-i18n="billing.subscribe.title">Subscribe</h1>
      <p class="rm-lead" data-i18n="billing.subscribe.lead">Everything on this site is free to read. A subscription opens the interactive subscriber dashboards and adds a weekly briefing, every member's full voting history and committee forecasts.</p>
      ${noticeBox('data-rm-billing-notice')}
      <form class="rm-billing-form" data-rm-billing-form novalidate>
        <fieldset class="rm-billing-plans">
          <legend data-i18n="billing.plans.legend">Choose a plan</legend>
${planOption('monthly', true)}
${planOption('yearly', false)}
        </fieldset>
        <div class="rm-billing-field" data-rm-billing-email-field>
          <label for="billing-email" data-i18n="billing.form.email">Email address</label>
          <p id="billing-email-help" class="rm-billing-help" data-i18n="billing.form.emailHelp">Sign in before you pay. We email you a link; open it and you come back here to pay for the plan you chose.</p>
          <input id="billing-email" name="email" type="email" autocomplete="email" spellcheck="false" aria-describedby="billing-email-help billing-email-error" data-testid="subscribe-email-input">
          <p id="billing-email-error" class="rm-billing-error" data-rm-billing-email-error hidden></p>
        </div>
        <button type="submit" class="rm-button rm-button--subscribe" data-rm-billing-continue data-testid="subscribe-continue-button" data-i18n="billing.form.continue">Continue to payment</button>
        <p class="rm-billing-help" data-i18n="billing.form.secure">You pay on the payment provider's secure page, and your card details never reach this site. Tax is added where your country requires it. You can cancel at any time.</p>
      </form>
      <section class="rm-billing-section" aria-labelledby="billing-compare-title">
        <h2 id="billing-compare-title" data-i18n="billing.compare.title">Free and subscriber features</h2>
        <table class="rm-table rm-billing-compare">
          <thead><tr><th scope="col" data-i18n="billing.compare.feature">Feature</th><th scope="col" data-i18n="${free.key}">${free.english}</th><th scope="col" data-i18n="${subscriber.key}">${subscriber.english}</th></tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </section>
    </div>`;
}

const ROBOTS_META_RE = /<meta name="robots" content="[^"]*">/;
/** A stylesheet link two or more folders up: `href="../../styles.css"`. */
const DEEP_STYLESHEET_RE = /(<link\b[^>]*\brel="stylesheet"[^>]*\bhref=")(?:\.\.\/){2,}styles\.css("[^>]*>)/g;

/**
 * Wrap a billing page body in the frame, load the main entry instead of the
 * frame's i18n entry, and add the language head script and alternates.
 * `noindex` replaces the frame's robots tag, for personal pages.
 */
export function renderBillingPage(
  opts: Omit<ChromeOptions, 'lang'>,
  body: string,
  extra: { readonly noindex?: boolean } = {},
): string {
  let html = renderChromedPage({ lang: 'en', ogType: 'website', heroBanner: false, currentSection: null, ...opts }, body);
  if (!html.includes(FRAME_ENTRY_TAG)) throw new Error(`frame entry script not found on ${opts.canonicalPath}`);
  html = html.replace(FRAME_ENTRY_TAG, () => MAIN_ENTRY_TAG);
  // Pages two folders deep (members/forecasts/…) would link `../../styles.css`,
  // which the build's static-pages step does not rewrite, so they were
  // served unstyled. The root path, like the module script above, is
  // rewritten to the built stylesheet.
  html = html.replace(DEEP_STYLESHEET_RE, (_m, before: string, after: string) => `${before}/styles.css${after}`);
  if (extra.noindex) {
    if (!ROBOTS_META_RE.test(html)) throw new Error(`robots meta not found on ${opts.canonicalPath}`);
    html = html.replace(ROBOTS_META_RE, () => '<meta name="robots" content="noindex, nofollow">');
  }
  return prepareUiPage(html, opts.canonicalPath);
}

/** The whole Subscribe page. */
export function renderSubscribePage(): string {
  return renderBillingPage({
    title: 'Subscribe',
    description: `Riksdagsmonitor is free to read. A subscription adds a weekly briefing, full voting histories and committee forecasts, for ${formatEuro(PLANS.monthly.priceEur)} a month or ${formatEuro(PLANS.yearly.priceEur)} a year.`,
    canonicalPath: SUBSCRIBE_PAGE_PATH,
  }, renderSubscribeBody());
}
