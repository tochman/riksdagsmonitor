/**
 * @file tests/sign-in/sign-in.test.ts
 * @description The sign-in page (unit U8): the email form posts to U1's
 * `/api/auth-sign-in` with a `returnTo` that must be a path on this site
 * (anything else falls back to the members' area), then says to check the
 * email. It names an expired link or an unavailable sign-in from U1's
 * callback.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initSignIn, safeReturnTo } from '../../src/browser/sign-in/sign-in.js';
import { safeReturnPath } from '../../supabase/functions/_shared/http.js';
import { renderSignInBody, renderSignInPage } from '../../scripts/generate-content-pages/sign-in.js';

function stubFetch(status = 202) {
  return vi.fn<BillingFetch>(async () => new Response(JSON.stringify({ status: 'sent' }), { status }));
}

function submit(email: string): void {
  document.querySelector<HTMLInputElement>('#signin-email')!.value = email;
  document.querySelector<HTMLFormElement>('[data-rm-signin-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function notice(): string {
  return document.querySelector('[data-rm-signin-notice]')?.textContent ?? '';
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderSignInBody();
});

describe('safeReturnTo', () => {
  it('keeps a path on this site and refuses anything else', () => {
    expect(safeReturnTo('/members/forecasts/')).toBe('/members/forecasts/');
    expect(safeReturnTo('/subscribe/?plan=yearly')).toBe('/subscribe/?plan=yearly');
    for (const bad of ['//evil.example/x', 'https://evil.example/', '/\\evil.example', 'javascript:alert(1)', '', null]) {
      expect(safeReturnTo(bad), String(bad)).toBe('/members/');
    }
  });

  it('agrees with the server check for every path it keeps', () => {
    for (const path of ['/members/', '/account/', '/subscribe/?plan=monthly', '/members/voting-history/#x']) {
      expect(safeReturnTo(path)).toBe(safeReturnPath(path));
    }
  });
});

describe('sign-in page', () => {
  it('posts the email with the page\'s returnTo, then says to check the email', async () => {
    const fetchFn = stubFetch();
    initSignIn({ fetchFn, search: '?returnTo=%2Fmembers%2Fforecasts%2F' });
    submit(' reader@example.org ');
    await vi.waitFor(() => expect(notice()).toContain(en.signIn.sent));
    expect(fetchFn).toHaveBeenCalledWith('/api/auth-sign-in', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ email: 'reader@example.org', returnTo: '/members/forecasts/' });
    expect(document.querySelector<HTMLFormElement>('[data-rm-signin-form]')!.hidden).toBe(true);
  });

  it('refuses a returnTo on another site and comes back to the members\' area', async () => {
    const fetchFn = stubFetch();
    initSignIn({ fetchFn, search: '?returnTo=https%3A%2F%2Fevil.example%2F' });
    submit('reader@example.org');
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalled());
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body)).returnTo).toBe('/members/');
  });

  it('checks the email before posting, and says when sign-in is unavailable', async () => {
    const fetchFn = stubFetch(503);
    initSignIn({ fetchFn, search: '' });
    submit('not-an-email');
    expect(fetchFn).not.toHaveBeenCalled();
    const input = document.querySelector<HTMLInputElement>('#signin-email')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.querySelector('[data-rm-signin-error]')?.textContent).toBe(en.signIn.invalidEmail);
    submit('reader@example.org');
    await vi.waitFor(() => expect(notice()).toContain(en.signIn.unavailable));
    expect(document.querySelector<HTMLFormElement>('[data-rm-signin-form]')!.hidden).toBe(false);
  });

  it('names an expired link or an unavailable sign-in from the callback', () => {
    initSignIn({ fetchFn: stubFetch(), search: '?error=link_expired' });
    expect(notice()).toContain(en.signIn.errors.linkExpired);
    document.body.innerHTML = renderSignInBody();
    initSignIn({ fetchFn: stubFetch(), search: '?error=signin_unavailable' });
    expect(notice()).toContain(en.signIn.errors.unavailable);
  });

  it('is a personal page: noindex', () => {
    expect(renderSignInPage()).toContain('<meta name="robots" content="noindex, nofollow">');
  });
});
