/**
 * @file tests/billing/notice-role.test.ts
 * @description The shared notice box (U7, interaction-spec "Notices"): an
 * error notice is announced at once with `role="alert"`, every other
 * notice politely with `role="status"`, as the dashboard gate does. One
 * box serves the sign-in, Subscribe, account and members' area pages.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { hideNotice, showNotice } from '../../src/browser/billing/api.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';

let box: HTMLElement;

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = '<div data-rm-billing-notice role="status" aria-live="polite" hidden></div>';
  box = document.querySelector<HTMLElement>('[data-rm-billing-notice]')!;
});

describe('notice role', () => {
  it('gives an error notice role="alert"', () => {
    showNotice(box, 'error', 'Sign-in is temporarily unavailable.');
    expect(box.getAttribute('role')).toBe('alert');
    expect(box.getAttribute('data-rm-tone')).toBe('error');
    expect(box.hidden).toBe(false);
  });

  it('gives an info notice role="status", also after an error', () => {
    showNotice(box, 'error', 'Failed.');
    showNotice(box, 'info', 'Check your email.', { href: '/sign-in/', labelKey: 'billing.links.signIn' });
    expect(box.getAttribute('role')).toBe('status');
    expect(box.querySelector('a')?.textContent).toBe(en.billing.links.signIn);
  });

  it('puts the box back to role="status" when it is hidden', () => {
    showNotice(box, 'error', 'Failed.');
    hideNotice(box);
    expect(box.getAttribute('role')).toBe('status');
    expect(box.hidden).toBe(true);
    expect(box.hasAttribute('data-rm-tone')).toBe(false);
  });
});
