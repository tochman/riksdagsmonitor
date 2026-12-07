/**
 * @module Tests/PublicPages/SignInDirectionA
 * @description The sign-in page in the Direction A layout (U7, US1.9
 * AC1.9.2, `A-SignIn`): one labelled email field and one button on the
 * narrow form width; the field error below the field in the error colours
 * with words and an icon; "check your email" as an info notice; the
 * expired-link and unavailable errors as error notices with
 * `role="alert"`; every hook kept; and the form still driven by
 * `src/browser/sign-in/sign-in.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderSignInBody } from '../../scripts/generate-content-pages/sign-in.js';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { initSignIn } from '../../src/browser/sign-in/sign-in.js';
import { declsFor, expectHooks, expectNoInlineStyles, resolveToken } from './member-pages-test-utils.js';

const stubFetch = (status: number): BillingFetch =>
  vi.fn<BillingFetch>(async () => new Response(JSON.stringify({ status: 'sent' }), { status }));

function submit(email: string): void {
  document.querySelector<HTMLInputElement>('#signin-email')!.value = email;
  document.querySelector<HTMLFormElement>('[data-rm-signin-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

const notice = (): HTMLElement => document.querySelector<HTMLElement>('[data-rm-signin-notice]')!;

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderSignInBody();
});

describe('sign-in page (U7, AC1.9.2)', () => {
  it('has one labelled email field and one submit button, on the narrow form width', () => {
    const page = document.querySelector('#sign-in')!;
    expect(page.classList.contains('rm-page--form')).toBe(true);
    const form = page.querySelector('[data-rm-signin-form]')!;
    expect(form.querySelectorAll('input')).toHaveLength(1);
    expect(form.querySelectorAll('button')).toHaveLength(1);
    expect(form.querySelector('label[for="signin-email"]')?.textContent).toBe('Email address');
    expect(form.querySelector('button')?.getAttribute('type')).toBe('submit');
    expect(form.querySelector('button')?.getAttribute('data-testid')).toBe('sign-in-submit-button');
    expect(form.querySelector('input')?.getAttribute('data-testid')).toBe('sign-in-email-input');
    expect(declsFor('.rm-page--form > *').get('max-inline-size')).toBe('var(--rm-form-width)');
    expectNoInlineStyles(page);
  });

  it('shows the field error below the field in the error colours, tied with aria-describedby, with words and an icon', async () => {
    initSignIn({ fetchFn: stubFetch(202), search: '' });
    submit('anna.lind.example.se');
    const input = document.querySelector<HTMLInputElement>('#signin-email')!;
    const error = document.querySelector<HTMLElement>('#signin-email-error')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain('signin-email-error');
    expect(error.hidden).toBe(false);
    expect(error.textContent).toBe(en.signIn.invalidEmail);
    expect(input.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(declsFor('.rm-billing-error').get('color')).toBe('var(--rm-color-error)');
    expect(resolveToken('var(--rm-color-error)', 'light')).toBe('#a4161a');
    expect(declsFor('.rm-billing-field input[aria-invalid="true"]').get('border-color')).toBe('var(--rm-color-error)');
    const icon = declsFor('.rm-billing-error::before');
    expect(icon.get('content')).toBe('""');
    expect(icon.get('background')).toBe('currentColor');
    expect(icon.get('mask')).toMatch(/^url\("data:image\/svg\+xml,/);
  });

  it('shows "check your email" as an info notice with role="status"', async () => {
    initSignIn({ fetchFn: stubFetch(202), search: '' });
    submit('reader@example.org');
    await vi.waitFor(() => expect(notice().textContent).toContain(en.signIn.sent));
    expect(notice().getAttribute('data-rm-tone')).toBe('info');
    expect(notice().getAttribute('role')).toBe('status');
    expect(declsFor('.rm-billing-notice').get('background')).toBe('var(--rm-color-info-ground)');
  });

  it('shows the expired-link and unavailable errors as error notices with role="alert"', async () => {
    initSignIn({ fetchFn: stubFetch(202), search: '?error=link_expired' });
    expect(notice().textContent).toContain(en.signIn.errors.linkExpired);
    expect(notice().getAttribute('data-rm-tone')).toBe('error');
    expect(notice().getAttribute('role')).toBe('alert');
    document.body.innerHTML = renderSignInBody();
    initSignIn({ fetchFn: stubFetch(503), search: '' });
    submit('reader@example.org');
    await vi.waitFor(() => expect(notice().textContent).toContain(en.signIn.unavailable));
    expect(notice().getAttribute('role')).toBe('alert');
    const error = declsFor('.rm-billing-notice[data-rm-tone="error"]');
    expect(error.get('border-inline-start-color')).toBe('var(--rm-color-error)');
    expect(error.get('background')).toBe('var(--rm-color-error-ground)');
  });

  it('keeps every sign-in hook exactly once', () => {
    expectHooks(document, 'signIn');
  });

  it('still submits through src/browser/sign-in/sign-in.ts: an address without "@" shows the error and posts nothing', async () => {
    const fetchFn = stubFetch(202);
    initSignIn({ fetchFn, search: '' });
    submit('no-at-sign.example.org');
    expect(document.querySelector<HTMLElement>('#signin-email-error')!.hidden).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
    submit('reader@example.org');
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
    expect(document.querySelector<HTMLElement>('#signin-email-error')!.hidden).toBe(true);
  });
});
