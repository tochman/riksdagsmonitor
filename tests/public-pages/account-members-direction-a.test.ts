/**
 * @module Tests/PublicPages/AccountMembersDirectionA
 * @description The account page and the members' area in the Direction A
 * layout (U7, US1.9 AC1.9.3, `A-Account-States`): ruled sections and
 * square panels on the account page, the delete dialog with its typed
 * DELETE confirmation, "checking" as a status line, the signed-out,
 * session-ended and subscription-ended info notices with one action each,
 * the unavailable error notice, every hook kept, and the members' tables
 * as ruled `.rm-table` with `data-label`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { renderAccountBody } from '../../scripts/generate-content-pages/account.js';
import { MEMBERS_PAGES, renderMembersBody, renderMembersPage, type MembersPageName } from '../../scripts/generate-content-pages/members.js';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initAccountPrivacy } from '../../src/browser/billing/account.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { findGate, membersFileUrl, openGate } from '../../src/browser/members/gate.js';
import { initVotingHistory } from '../../src/browser/members/voting-history.js';
import { declsFor, expectHooks, expectNoInlineStyles, resolveToken, text, type HookPage } from './member-pages-test-utils.js';

const PAGE_HOOKS: Record<MembersPageName, HookPage> = {
  hub: 'membersHub',
  votingHistory: 'membersVotingHistory',
  forecasts: 'membersForecasts',
  briefings: 'membersBriefings',
  savedSearches: 'membersSavedSearches',
};
const NAMES = Object.keys(MEMBERS_PAGES) as MembersPageName[];

function reply(status: number, body: unknown): BillingFetch {
  return vi.fn<BillingFetch>(async () => new Response(JSON.stringify(body), { status }));
}

/** Run the members' access check on the forecasts page with one answer. */
async function gateWith(status: number, body: unknown): Promise<HTMLElement> {
  document.body.innerHTML = renderMembersBody('forecasts');
  await openGate(findGate(document)!, reply(status, body), membersFileUrl('forecasts.json'), '/members/forecasts/');
  return document.querySelector<HTMLElement>('[data-rm-members-notice]')!;
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

describe('account page (U7, AC1.9.3)', () => {
  it('shows the plan section and the privacy section as ruled sections, with square panels', () => {
    document.body.innerHTML = renderAccountBody();
    const page = document.querySelector('#billing-account')!;
    expect(page.classList.contains('rm-account')).toBe(true);
    const sections = [...page.querySelectorAll(':scope > section.rm-billing-section')];
    expect(sections).toHaveLength(2);
    expect(sections[0]!.hasAttribute('data-rm-billing-plan-section')).toBe(true);
    expect(declsFor('.rm-billing-section').get('border-block-start')).toBe('var(--rm-rule-width) solid var(--rm-color-rule)');
    expect(declsFor('.rm-account > .rm-billing-section:first-of-type').get('border-block-start')).toBe('4px solid var(--rm-color-ink)');
    expect(declsFor('.rm-billing-dialog').get('border-radius')).toBe('0');
    expect(declsFor('.rm-billing-plan').get('border-radius')).toBe('0');
    expectNoInlineStyles(page);
  });

  it('keeps the delete dialog title, help text, typed DELETE and the disabled Delete button until it matches', () => {
    document.body.innerHTML = renderAccountBody();
    initAccountPrivacy({ fetchFn: reply(200, {}), saveFile: vi.fn() });
    document.querySelector<HTMLButtonElement>('[data-rm-privacy-delete]')!.click();
    const dialog = document.querySelector<HTMLDialogElement>('dialog[data-rm-privacy-dialog]')!;
    expect(dialog.open).toBe(true);
    expect(text(document.getElementById(dialog.getAttribute('aria-labelledby')!))).toBe('Delete your account?');
    expect(text(document.getElementById(dialog.getAttribute('aria-describedby')!))).toContain('Type DELETE');
    const confirm = document.querySelector<HTMLButtonElement>('[data-rm-privacy-confirm]')!;
    const input = document.querySelector<HTMLInputElement>('#privacy-confirm')!;
    expect(confirm.disabled).toBe(true);
    input.value = 'DELET';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(confirm.disabled).toBe(true);
    input.value = 'DELETE';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(confirm.disabled).toBe(false);
    expect(confirm.classList.contains('rm-button--danger')).toBe(true);
    const danger = declsFor('.rm-button.rm-button--danger');
    expect(resolveToken(danger.get('background')!, 'light')).toBe('#a4161a');
    expect(declsFor('.rm-billing-dialog').get('border-block-start')).toBe('4px solid var(--rm-color-error)');
  });

  it('keeps every account hook for download and delete, and download still saves the file', async () => {
    document.body.innerHTML = renderAccountBody();
    expectHooks(document, 'account');
    const saveFile = vi.fn<(blob: Blob, name: string) => void>();
    initAccountPrivacy({ fetchFn: reply(200, { format: 'riksdagsmonitor-personal-data' }), saveFile });
    document.querySelector<HTMLButtonElement>('[data-rm-privacy-download]')!.click();
    await vi.waitFor(() => expect(saveFile).toHaveBeenCalledTimes(1));
    for (const hook of ['download', 'delete', 'confirm', 'cancel']) {
      expect(document.querySelector(`[data-rm-privacy-${hook}]`)?.getAttribute('data-testid'), hook).toBe(`account-${hook}-button`);
    }
  });
});

describe('members\' area (U7, AC1.9.3, A-Account-States)', () => {
  it('shows "checking" as a status line before the content on each page', () => {
    for (const name of NAMES) {
      document.body.innerHTML = renderMembersBody(name);
      const loading = document.querySelector('[data-rm-members-loading]')!;
      expect(loading.getAttribute('role'), name).toBe('status');
      expect(text(loading)).toBe(en.members.gate.checking);
      const content = document.querySelector('[data-rm-members-content]')!;
      expect(loading.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING, name).toBeTruthy();
      expectNoInlineStyles(document.body);
    }
  });

  it('shows signed out, session ended and subscription ended as info notices with their single action', async () => {
    const cases: Array<[number, string, string, string]> = [
      [401, 'signed_out', en.members.gate.signedOut, en.billing.links.signIn],
      [401, 'session_expired', en.members.gate.sessionExpired, en.billing.links.signIn],
      [403, 'subscription_ended', en.members.gate.ended, en.members.gate.renew],
    ];
    for (const [status, error, sentence, action] of cases) {
      const notice = await gateWith(status, { error });
      expect(notice.getAttribute('data-rm-tone'), error).toBe('info');
      expect(notice.getAttribute('role'), error).toBe('status');
      expect(notice.textContent, error).toContain(sentence);
      const links = [...notice.querySelectorAll('a')];
      expect(links.map((a) => a.textContent), error).toEqual([action]);
      expect(document.querySelector<HTMLElement>('[data-rm-members-content]')!.hidden).toBe(true);
    }
    const info = declsFor('.rm-members-notice');
    expect(info.get('background')).toBe('var(--rm-color-info-ground)');
    expect(info.get('border-inline-start')).toBe('var(--rm-focus-width) solid var(--rm-color-accent)');
    expect(declsFor('.rm-members-notice a').get('background')).toBe('var(--rm-color-accent)');
  });

  it('shows service unavailable as an error notice with role="alert"', async () => {
    const notice = await gateWith(503, { error: 'members_unavailable' });
    expect(notice.getAttribute('data-rm-tone')).toBe('error');
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.textContent).toContain(en.members.gate.unavailable);
    expect(notice.querySelectorAll('a')).toHaveLength(0);
    const error = declsFor('.rm-members-notice[data-rm-tone="error"]');
    expect(error.get('border-inline-start-color')).toBe('var(--rm-color-error)');
    expect(error.get('background')).toBe('var(--rm-color-error-ground)');
  });

  it('links the stylesheet from the site root on pages two folders deep, so the build styles them', () => {
    const page = renderMembersPage('forecasts');
    expect(page).toMatch(/<link rel="stylesheet"[^>]*href="\/styles\.css"/);
    expect(page).not.toContain('../../styles.css');
  });

  it('keeps every members\' hook exactly once on each of the 5 pages', () => {
    for (const name of NAMES) {
      document.body.innerHTML = renderMembersBody(name);
      expectHooks(document, PAGE_HOOKS[name]);
    }
  });

  it('uses .rm-table with data-label for the members\' tables', async () => {
    document.body.innerHTML = renderMembersBody('votingHistory');
    const table = document.querySelector('[data-rm-members-votes]')!;
    expect(table.classList.contains('rm-table')).toBe(true);
    const fetchFn = vi.fn<BillingFetch>(async (url) => {
      const body = url.includes('index.json')
        ? { version: 1, members: [{ id: '0999000000002', name: 'Mitt Iperioden', party: 'M' }] }
        : { version: 1, personId: '0999000000002', name: 'Mitt Iperioden', party: 'M', votes: [{ voteId: 'v1', date: '2027-01-20', matter: 'FiU1', point: '1', subject: 'Statens budget', vote: 'yes' }] };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    await initVotingHistory({ fetchFn, language: 'en' });
    const search = document.querySelector<HTMLInputElement>('[data-rm-members-search]')!;
    search.value = 'mitt';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector<HTMLElement>('[data-rm-members-options] [role="option"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await vi.waitFor(() => expect(table.querySelectorAll('tbody tr')).toHaveLength(1));
    const labels = [...table.querySelectorAll('tbody td')].map((td) => td.getAttribute('data-label'));
    expect(labels).toEqual([
      en.members.history.columns.date,
      en.members.history.columns.matter,
      en.members.history.columns.subject,
      en.members.history.columns.vote,
    ]);
  });
});
