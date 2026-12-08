/**
 * @file tests/members/gate.test.ts
 * @description The members' pages in the browser (unit U8): the shared
 * access check turns the API's answer into the signed-out notice with a
 * sign-in link that comes back to the page (AC8.4.1, AC8.4.3), the
 * session-expired notice (AC8.4.4), and the lapsed notice with a renew link
 * (AC8.4.2). Nothing of the members' content is shown before the check
 * passes. The hub and the briefings page use it, and every new text exists
 * in all 14 locales.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { findGate, membersFileUrl, openGate, MEMBERS_BRIEFINGS_ENDPOINT } from '../../src/browser/members/gate.js';
import { initHub } from '../../src/browser/members/hub.js';
import { initBriefings } from '../../src/browser/members/briefings.js';
import { MEMBERS_PAGES, renderMembersBody, renderMembersPage } from '../../scripts/generate-content-pages/members.js';

interface Reply {
  status: number;
  body?: unknown;
}

function stubFetch(replies: Record<string, Reply | (() => Promise<Reply>)>) {
  return vi.fn<BillingFetch>(async (url) => {
    const entry = replies[url];
    if (!entry) throw new TypeError(`no stub for ${url}`);
    const reply = typeof entry === 'function' ? await entry() : entry;
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status });
  });
}

function show(page: keyof typeof MEMBERS_PAGES): void {
  document.body.innerHTML = renderMembersBody(page);
}

function noticeText(): string {
  return document.querySelector('[data-rm-members-notice]')?.textContent ?? '';
}

function content(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-rm-members-content]')!;
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

describe('members gate', () => {
  it('builds the members-file address with the path encoded', () => {
    expect(membersFileUrl('voting-history/0999.json')).toBe('/api/members-file?path=voting-history%2F0999.json');
  });

  it('signed out, says so and links to sign-in coming back to the page (AC8.4.1, AC8.4.3)', async () => {
    show('forecasts');
    const fetchFn = stubFetch({ '/api/members-file?path=forecasts.json': { status: 401, body: { error: 'signed_out' } } });
    const body = await openGate(findGate(document)!, fetchFn, membersFileUrl('forecasts.json'), '/members/forecasts/');
    expect(body).toBeNull();
    expect(noticeText()).toContain(en.members.gate.signedOut);
    expect(document.querySelector<HTMLAnchorElement>('[data-rm-members-notice] a')!.getAttribute('href')).toBe('/sign-in/?returnTo=%2Fmembers%2Fforecasts%2F');
    expect(content().hidden).toBe(true);
    expect(fetchFn).toHaveBeenCalledWith('/api/members-file?path=forecasts.json', expect.objectContaining({ credentials: 'include' }));
  });

  it('says when the session has ended (AC8.4.4)', async () => {
    show('forecasts');
    const fetchFn = stubFetch({ '/api/members-file?path=forecasts.json': { status: 401, body: { error: 'session_expired' } } });
    await openGate(findGate(document)!, fetchFn, membersFileUrl('forecasts.json'), '/members/forecasts/');
    expect(noticeText()).toContain(en.members.gate.sessionExpired);
    expect(content().hidden).toBe(true);
  });

  it('for a lapsed subscription, says so and links to renew (AC8.4.2)', async () => {
    show('forecasts');
    const fetchFn = stubFetch({ '/api/members-file?path=forecasts.json': { status: 403, body: { error: 'subscription_ended' } } });
    await openGate(findGate(document)!, fetchFn, membersFileUrl('forecasts.json'), '/members/forecasts/');
    expect(noticeText()).toContain(en.members.gate.ended);
    const link = document.querySelector<HTMLAnchorElement>('[data-rm-members-notice] a')!;
    expect(link.getAttribute('href')).toBe('/subscribe/');
    expect(link.textContent).toBe(en.members.gate.renew);
  });

  it('says the area is unavailable on a 503 or a network failure', async () => {
    show('forecasts');
    await openGate(findGate(document)!, stubFetch({ '/api/members-file?path=forecasts.json': { status: 503, body: { error: 'members_unavailable' } } }), membersFileUrl('forecasts.json'), '/members/forecasts/');
    expect(noticeText()).toContain(en.members.gate.unavailable);
    show('forecasts');
    const failing = vi.fn<BillingFetch>(async () => {
      throw new TypeError('offline');
    });
    await openGate(findGate(document)!, failing, membersFileUrl('forecasts.json'), '/members/forecasts/');
    expect(noticeText()).toContain(en.members.gate.unavailable);
  });

  it('shows nothing of the content until the check has passed', async () => {
    show('forecasts');
    let release: (reply: Reply) => void = () => undefined;
    const pending = new Promise<Reply>((resolveReply) => {
      release = resolveReply;
    });
    const opening = openGate(findGate(document)!, stubFetch({ '/api/members-file?path=forecasts.json': () => pending }), membersFileUrl('forecasts.json'), '/members/forecasts/');
    expect(content().hidden).toBe(true);
    expect(document.querySelector<HTMLElement>('[data-rm-members-loading]')!.hidden).toBe(false);
    release({ status: 200, body: { version: 1, committees: [] } });
    expect(await opening).toEqual({ version: 1, committees: [] });
    expect(content().hidden).toBe(false);
    expect(document.querySelector<HTMLElement>('[data-rm-members-loading]')!.hidden).toBe(true);
  });

  it('every members page is a static shell: no members content and noindex', () => {
    for (const page of Object.keys(MEMBERS_PAGES) as Array<keyof typeof MEMBERS_PAGES>) {
      const html = renderMembersPage(page);
      expect(html, page).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(html, page).toMatch(/data-rm-members-content[^>]*hidden/);
      expect(html, page).not.toContain('/api/members-file');
    }
  });
});

describe('members hub', () => {
  it('gates through the briefings, then shows the count of new alert items', async () => {
    show('hub');
    await initHub({
      fetchFn: stubFetch({
        [MEMBERS_BRIEFINGS_ENDPOINT]: { status: 200, body: { issues: [] } },
        '/api/saved-searches': { status: 200, body: { limit: 25, searches: [{ id: 'a', query: 'skatt', newItems: 2 }, { id: 'b', query: 'skola', newItems: 1 }] } },
      }),
    });
    expect(content().hidden).toBe(false);
    expect(document.querySelector('[data-rm-members-new-count]')?.textContent).toBe('New items in your latest alerts: 3');
    expect(document.querySelectorAll('[data-rm-members-content] a[href^="/members/"]').length).toBe(4);
  });

  it('signed out, shows only the notice', async () => {
    show('hub');
    const fetchFn = stubFetch({ [MEMBERS_BRIEFINGS_ENDPOINT]: { status: 401, body: { error: 'signed_out' } } });
    await initHub({ fetchFn });
    expect(content().hidden).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});

describe('briefings page (AC8.5.1)', () => {
  const ISSUE = '11111111-1111-4111-8111-111111111111';

  it('lists the issues newest first and opens one', async () => {
    show('briefings');
    await initBriefings({
      language: 'sv',
      fetchFn: stubFetch({
        [MEMBERS_BRIEFINGS_ENDPOINT]: {
          status: 200,
          body: { issues: [
            { id: ISSUE, week: '2026-W49', titleEn: 'Week 49', titleSv: 'Vecka 49', publishedAt: '2026-12-04T07:00:00.000Z' },
            { id: '22222222-2222-4222-8222-222222222222', week: '2026-W48', titleEn: 'Week 48', titleSv: 'Vecka 48', publishedAt: '2026-11-27T07:00:00.000Z' },
          ] },
        },
        [`${MEMBERS_BRIEFINGS_ENDPOINT}?id=${ISSUE}`]: {
          status: 200,
          body: { issue: { id: ISSUE, week: '2026-W49', titleEn: 'Week 49', titleSv: 'Vecka 49', publishedAt: '2026-12-04T07:00:00.000Z', bodyEn: 'First.\n\nSecond.', bodySv: 'Första.\n\nAndra.' } },
        },
      }),
    });
    const items = [...document.querySelectorAll('[data-rm-members-briefing]')].map((item) => item.textContent ?? '');
    expect(items[0]).toContain('Vecka 49');
    expect(items[1]).toContain('Vecka 48');
    document.querySelector<HTMLButtonElement>('[data-rm-members-briefing] button')!.click();
    await vi.waitFor(() => expect(document.querySelectorAll('[data-rm-members-issue] p')).toHaveLength(2));
    expect(document.querySelector('[data-rm-members-issue] h2')?.textContent).toBe('Vecka 49');
    expect(document.querySelector('[data-rm-members-issue]')?.innerHTML).not.toContain('<script');
  });

  it('says when there are no issues yet', async () => {
    show('briefings');
    await initBriefings({ language: 'en', fetchFn: stubFetch({ [MEMBERS_BRIEFINGS_ENDPOINT]: { status: 200, body: { issues: [] } } }) });
    expect(document.querySelector('[data-rm-members-empty]')?.textContent).toBe(en.members.briefings.empty);
  });
});

describe('members, sign-in and privacy texts', () => {
  const LOCALES = ['en', 'sv', 'da', 'no', 'fi', 'de', 'fr', 'es', 'nl', 'ar', 'he', 'ja', 'ko', 'zh'];

  function flatten(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) return [prefix];
    return Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key));
  }

  function keysOf(lang: string): string[] {
    const json = JSON.parse(readFileSync(resolve(process.cwd(), `src/browser/i18n/locales/${lang}.json`), 'utf8')) as Record<string, unknown>;
    return flatten({ members: json.members, signIn: json.signIn, privacy: json.privacy }).filter((key) => !key.endsWith('undefined'));
  }

  it('exist in all 14 locales with the same keys', () => {
    const english = keysOf('en');
    expect(english.length).toBeGreaterThan(40);
    for (const lang of LOCALES) expect(keysOf(lang), lang).toEqual(english);
  });
});
