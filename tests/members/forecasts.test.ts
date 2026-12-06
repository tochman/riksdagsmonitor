/**
 * @file tests/members/forecasts.test.ts
 * @description The committee forecasts page (unit U8, AC8.11.1, AC8.11.2,
 * AC8.11.4): each committee's open matters with the expected week and the
 * basis of the estimate, or "Too little data to estimate".
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initForecasts, weekText } from '../../src/browser/members/forecasts.js';
import { renderMembersBody } from '../../scripts/generate-content-pages/members.js';

const FILE = {
  version: 1,
  generatedAt: '2027-03-01T04:30:00.000Z',
  term: '2026–2030',
  committees: [
    {
      committee: 'FIU',
      matters: [
        { id: 'FiU20', title: 'Vårändringsbudget', receivedOn: '2027-02-01', forecast: { kind: 'forecast', expectedWeek: '2027-W12', expectedOn: '2027-03-22', medianDays: 49, mattersCounted: 14 } },
      ],
    },
    {
      committee: 'UBU',
      matters: [
        { id: 'UbU9', title: 'Skolans styrning', receivedOn: '2027-02-10', forecast: { kind: 'too-little-data', mattersCounted: 2, minimumMatters: 5 } },
      ],
    },
  ],
};

function stubFetch(status: number, body: unknown) {
  return vi.fn<BillingFetch>(async () => new Response(JSON.stringify(body), { status }));
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderMembersBody('forecasts');
});

describe('weekText', () => {
  it('reads an ISO week as a week number and year', () => {
    expect(weekText('2027-W12')).toBe('week 12, 2027');
    expect(weekText('2027-W03')).toBe('week 3, 2027');
    expect(weekText('not a week')).toBe('not a week');
  });
});

describe('forecasts page', () => {
  it('lists each committee with the expected week and its basis (AC8.11.1, AC8.11.2)', async () => {
    await initForecasts({ fetchFn: stubFetch(200, FILE) });
    const sections = document.querySelectorAll('[data-rm-members-committee]');
    expect(sections).toHaveLength(2);
    expect(sections[0].querySelector('h2')?.textContent).toBe('FIU');
    const matter = sections[0].querySelector('li')?.textContent ?? '';
    expect(matter).toContain('FiU20');
    expect(matter).toContain('Vårändringsbudget');
    expect(matter).toContain('Expected in week 12, 2027');
    expect(matter).toContain("Based on the committee's median handling time this term (14 matters)");
  });

  it('says "Too little data to estimate" when the committee has handled too few matters (AC8.11.4)', async () => {
    await initForecasts({ fetchFn: stubFetch(200, FILE) });
    const matter = document.querySelectorAll('[data-rm-members-committee]')[1].querySelector('li')?.textContent ?? '';
    expect(matter).toContain(en.members.forecasts.tooLittleData);
    expect(matter).not.toContain('Expected in');
  });

  it('says when no committee has open matters, and shows nothing when the check fails', async () => {
    await initForecasts({ fetchFn: stubFetch(200, { ...FILE, committees: [] }) });
    expect(document.querySelector('[data-rm-members-empty]')?.textContent).toBe(en.members.forecasts.empty);
    document.body.innerHTML = renderMembersBody('forecasts');
    await initForecasts({ fetchFn: stubFetch(403, { error: 'subscription_ended' }) });
    expect(document.querySelectorAll('[data-rm-members-committee]')).toHaveLength(0);
    expect(document.querySelector('[data-rm-members-notice]')?.textContent).toContain(en.members.gate.ended);
  });
});
