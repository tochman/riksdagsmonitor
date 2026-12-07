/**
 * @module Infrastructure/GenerateContentPages/SignIn
 * @description The sign-in page (`sign-in/index.html`, unit U8). U6's pages
 * and the members' area link to `/sign-in/?returnTo=…`; the page asks for an
 * email address and `src/browser/sign-in/sign-in.ts` posts it to U1's
 * `/api/auth-sign-in`. There is no password: the reader opens the emailed
 * link. Personal, so `noindex` and out of the sitemap. Texts carry
 * `signIn.*` `data-i18n` keys in the 14 interface languages.
 *
 * Direction A (US-0405 U7, AC1.9.2, `A-SignIn`): the narrow form width
 * (`.rm-page--form`), the form under a 4 px ink rule, the field error
 * below the field in the error colours with an icon, and "check your
 * email" and the errors as the shared info and error notices.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { noticeBox, renderBillingPage } from './subscribe.js';

/** Where the sign-in page is written, relative to the site root. */
export const SIGN_IN_PAGE_PATH = 'sign-in/index.html';

/** The page content between the frame's header and footer. */
export function renderSignInBody(): string {
  return `    <div class="rm-page rm-page--form rm-billing" id="sign-in">
      <h1 data-i18n="signIn.title">Sign in</h1>
      <p class="rm-lead" data-i18n="signIn.lead">We email you a link. Open it on this device and you are signed in; there is no password.</p>
      ${noticeBox('data-rm-signin-notice')}
      <form class="rm-billing-form rm-billing-form--ruled" data-rm-signin-form novalidate>
        <div class="rm-billing-field">
          <label for="signin-email" data-i18n="signIn.email">Email address</label>
          <input id="signin-email" name="email" type="email" autocomplete="email" spellcheck="false" required aria-describedby="signin-email-error" data-testid="sign-in-email-input">
          <p id="signin-email-error" class="rm-billing-error" data-rm-signin-error hidden></p>
        </div>
        <button type="submit" class="rm-button" data-rm-signin-submit data-testid="sign-in-submit-button" data-i18n="signIn.submit">Email me a sign-in link</button>
        <p class="rm-billing-help"><span data-i18n="signIn.noAccount">No subscription yet?</span> <a href="/subscribe/" data-testid="sign-in-plans-link" data-i18n="billing.links.plans">See the plans</a></p>
      </form>
    </div>`;
}

/** The whole sign-in page. */
export function renderSignInPage(): string {
  return renderBillingPage({
    title: 'Sign in',
    description: 'Sign in to Riksdagsmonitor with a link sent to your email.',
    canonicalPath: SIGN_IN_PAGE_PATH,
  }, renderSignInBody(), { noindex: true });
}
