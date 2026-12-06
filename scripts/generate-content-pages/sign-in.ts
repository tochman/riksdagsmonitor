/**
 * @module Infrastructure/GenerateContentPages/SignIn
 * @description The sign-in page (`sign-in/index.html`, unit U8). U6's pages
 * and the members' area link to `/sign-in/?returnTo=…`; the page asks for an
 * email address and `src/browser/sign-in/sign-in.ts` posts it to U1's
 * `/api/auth-sign-in`. There is no password: the reader opens the emailed
 * link. Personal, so `noindex` and out of the sitemap. Texts carry
 * `signIn.*` `data-i18n` keys in the 14 interface languages.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { renderBillingPage } from './subscribe.js';

/** Where the sign-in page is written, relative to the site root. */
export const SIGN_IN_PAGE_PATH = 'sign-in/index.html';

/** The page content between the frame's header and footer. */
export function renderSignInBody(): string {
  return `    <div class="rm-page rm-billing" id="sign-in">
      <h1 data-i18n="signIn.title">Sign in</h1>
      <p class="rm-lead" data-i18n="signIn.lead">We email you a link. Open it on this device and you are signed in; there is no password.</p>
      <div class="rm-billing-notice" data-rm-signin-notice role="status" aria-live="polite" hidden></div>
      <form class="rm-billing-form" data-rm-signin-form novalidate>
        <div class="rm-billing-field">
          <label for="signin-email" data-i18n="signIn.email">Email address</label>
          <input id="signin-email" name="email" type="email" autocomplete="email" spellcheck="false" required aria-describedby="signin-email-error">
          <p id="signin-email-error" class="rm-billing-error" data-rm-signin-error hidden></p>
        </div>
        <button type="submit" class="rm-button" data-rm-signin-submit data-i18n="signIn.submit">Email me a sign-in link</button>
        <p class="rm-billing-help"><span data-i18n="signIn.noAccount">No subscription yet?</span> <a href="/subscribe/" data-i18n="billing.links.plans">See the plans</a></p>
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
