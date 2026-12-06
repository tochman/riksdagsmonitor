/**
 * @file tests/billing/account-privacy.test.ts
 * @description The privacy section of the account page (unit U8): "Download
 * my data" saves the JSON file from `/api/account-export` (AC8.10.3), and
 * "Delete my account" asks for the typed word DELETE in a dialog before it
 * posts to `/api/account-delete`, then says the account is deleted
 * (AC8.10.4).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initAccountPrivacy } from '../../src/browser/billing/account.js';
import { renderAccountBody } from '../../scripts/generate-content-pages/account.js';

function stubFetch(replies: { export?: number; delete?: number } = {}) {
  return vi.fn<BillingFetch>(async (url) => {
    if (url === '/api/account-export') return new Response('{"format":"riksdagsmonitor-personal-data"}', { status: replies.export ?? 200 });
    if (url === '/api/account-delete') return new Response(JSON.stringify({ deleted: true }), { status: replies.delete ?? 200 });
    throw new TypeError(`no stub for ${url}`);
  });
}

function el<T extends HTMLElement>(selector: string): T {
  return document.querySelector<T>(selector)!;
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderAccountBody();
});

describe('download my data (AC8.10.3)', () => {
  it('saves the file the export returns', async () => {
    const saveFile = vi.fn<(blob: Blob, name: string) => void>();
    initAccountPrivacy({ fetchFn: stubFetch(), saveFile });
    el<HTMLButtonElement>('[data-rm-privacy-download]').click();
    await vi.waitFor(() => expect(saveFile).toHaveBeenCalled());
    const [blob, name] = saveFile.mock.calls[0];
    expect(name).toBe('riksdagsmonitor-data.json');
    expect(await blob.text()).toContain('riksdagsmonitor-personal-data');
  });

  it('asks to sign in on a 401 and says so when the export fails', async () => {
    const saveFile = vi.fn<(blob: Blob, name: string) => void>();
    initAccountPrivacy({ fetchFn: stubFetch({ export: 401 }), saveFile });
    el<HTMLButtonElement>('[data-rm-privacy-download]').click();
    await vi.waitFor(() => expect(el('[data-rm-privacy-notice]').textContent).toContain(en.billing.account.signedOut));
    document.body.innerHTML = renderAccountBody();
    initAccountPrivacy({ fetchFn: stubFetch({ export: 503 }), saveFile });
    el<HTMLButtonElement>('[data-rm-privacy-download]').click();
    await vi.waitFor(() => expect(el('[data-rm-privacy-notice]').textContent).toContain(en.privacy.account.downloadFailed));
    expect(saveFile).not.toHaveBeenCalled();
  });
});

describe('delete my account (AC8.10.4)', () => {
  it('needs the typed word DELETE before the confirm button works', () => {
    const fetchFn = stubFetch();
    initAccountPrivacy({ fetchFn, saveFile: vi.fn() });
    el<HTMLButtonElement>('[data-rm-privacy-delete]').click();
    expect(el<HTMLDialogElement>('[data-rm-privacy-dialog]').open).toBe(true);
    const confirm = el<HTMLButtonElement>('[data-rm-privacy-confirm]');
    const input = el<HTMLInputElement>('[data-rm-privacy-confirm-input]');
    expect(confirm.disabled).toBe(true);
    input.value = 'delete';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(confirm.disabled).toBe(true);
    input.value = 'DELETE';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(confirm.disabled).toBe(false);
    el<HTMLButtonElement>('[data-rm-privacy-cancel]').click();
    expect(el<HTMLDialogElement>('[data-rm-privacy-dialog]').open).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('posts the confirmation, then shows the deleted notice with a link home', async () => {
    const fetchFn = stubFetch();
    initAccountPrivacy({ fetchFn, saveFile: vi.fn() });
    el<HTMLButtonElement>('[data-rm-privacy-delete]').click();
    const input = el<HTMLInputElement>('[data-rm-privacy-confirm-input]');
    input.value = 'DELETE';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    el<HTMLButtonElement>('[data-rm-privacy-confirm]').click();
    await vi.waitFor(() => expect(el('[data-rm-privacy-notice]').textContent).toContain(en.privacy.account.deleted));
    expect(fetchFn).toHaveBeenCalledWith('/api/account-delete', expect.objectContaining({ method: 'POST', credentials: 'include', body: JSON.stringify({ confirm: 'DELETE' }) }));
    expect(el<HTMLAnchorElement>('[data-rm-privacy-notice] a').getAttribute('href')).toBe('/');
    expect(el<HTMLDialogElement>('[data-rm-privacy-dialog]').open).toBe(false);
    expect(el<HTMLElement>('[data-rm-privacy-controls]').hidden).toBe(true);
  });

  it('says nothing was deleted when the delete fails', async () => {
    initAccountPrivacy({ fetchFn: stubFetch({ delete: 503 }), saveFile: vi.fn() });
    el<HTMLButtonElement>('[data-rm-privacy-delete]').click();
    const input = el<HTMLInputElement>('[data-rm-privacy-confirm-input]');
    input.value = 'DELETE';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    el<HTMLButtonElement>('[data-rm-privacy-confirm]').click();
    await vi.waitFor(() => expect(el('[data-rm-privacy-notice]').textContent).toContain(en.privacy.account.deleteFailed));
    expect(el<HTMLElement>('[data-rm-privacy-controls]').hidden).toBe(false);
  });
});
