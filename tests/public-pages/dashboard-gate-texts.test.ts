/**
 * @file tests/public-pages/dashboard-gate-texts.test.ts
 * @description The subscriber gate's interface texts (US-0405 U6, NFR3,
 * ADR-002): every `dashboardGate.*` key in all 14 locales, the English
 * wording of the `A-Dashboard-Gated` and `A-Account-States` boards, no
 * claim of exclusive or private data, and right-to-left notices in Arabic
 * and Hebrew.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { initDashboardGate } from '../../src/browser/dashboards/gate.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import { SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import ar from '../../src/browser/i18n/locales/ar.json';
import en from '../../src/browser/i18n/locales/en.json';
import { REPO_ROOT, fixturePath } from './fixtures.js';

type Texts = Record<string, unknown>;

function readLocale(lang: string): Texts {
  return JSON.parse(readFileSync(join(REPO_ROOT, 'src', 'browser', 'i18n', 'locales', `${lang}.json`), 'utf8')) as Texts;
}

/** Every leaf under `node` as `[dotted key, value]`. */
function leaves(node: unknown, prefix: string): Array<[string, unknown]> {
  if (typeof node !== 'object' || node === null) return [[prefix, node]];
  return Object.entries(node as Texts).flatMap(([key, value]) => leaves(value, `${prefix}.${key}`));
}

const gateTexts = (lang: string): Array<[string, unknown]> => leaves(readLocale(lang).dashboardGate, 'dashboardGate');

describe('dashboard gate texts (NFR3, ADR-002)', () => {
  it('every dashboardGate key exists and is non-empty in all 14 locales', () => {
    const englishKeys = gateTexts('en').map(([key]) => key).sort();
    expect(englishKeys.length).toBeGreaterThanOrEqual(12);
    expect(SUPPORTED_LANGUAGES).toHaveLength(14);
    for (const lang of SUPPORTED_LANGUAGES) {
      const texts = gateTexts(lang);
      expect(texts.map(([key]) => key).sort(), lang).toEqual(englishKeys);
      for (const [key, value] of texts) expect(typeof value === 'string' && value.trim().length > 0, `${lang} ${key}`).toBe(true);
    }
  });

  it('the English texts match the boards', () => {
    expect(en.dashboardGate).toMatchObject({
      checking: 'Checking your subscription…',
      title: 'For subscribers',
      sentence: 'This dashboard is for subscribers. Sign in if you already subscribe, or see what a subscription includes.',
      subscribe: 'Subscribe',
      signIn: 'Sign in',
      whatYouGet: 'What you get with this dashboard',
      freeLead: 'Free dashboards stay open to everyone:',
      renew: 'Renew your subscription',
      freeNames: { attendance: 'Attendance', closeVotes: 'Close votes', governmentAlignment: 'Government alignment', committeeWorkload: 'Committee workload' },
    });
  });

  it('no gate text claims exclusive, private or subscriber-only data', () => {
    const banned = {
      en: [/exclusive/i, /private data/i, /only subscribers can see the data/i],
      sv: [/exklusiv/i, /privata data|privat data/i, /bara prenumeranter kan se data/i],
    } as const;
    for (const lang of ['en', 'sv'] as const) {
      expect(gateTexts(lang).filter(([, value]) => typeof value === 'string').length, lang).toBeGreaterThan(0);
      for (const [key, value] of gateTexts(lang)) {
        for (const pattern of banned[lang]) expect(String(value), `${lang} ${key}`).not.toMatch(pattern);
      }
    }
  });

  it('Arabic and Hebrew texts exist, and the notice takes its direction from the interface language', async () => {
    for (const lang of ['ar', 'he']) {
      const title = (readLocale(lang).dashboardGate as Texts | undefined)?.title;
      expect(typeof title === 'string' && title !== en.dashboardGate.title, lang).toBe(true);
    }
    await initI18n({ language: 'ar', applyToDocument: false, resources: { en, ar } });
    const parsed = new DOMParser().parseFromString(readFileSync(fixturePath('gate', 'subscriber-dashboard.html'), 'utf8'), 'text/html');
    document.body.innerHTML = parsed.body.innerHTML;
    await initDashboardGate(document, { access: async () => 'signed-out', mount: vi.fn(), language: 'ar', location: { pathname: '/dashboards/parties.html', search: '' } });
    const notice = document.querySelector<HTMLElement>('[data-rm-gate-notice]')!;
    expect(notice.dir).toBe('rtl');
    expect(notice.textContent).toContain(ar.dashboardGate.title);
    expect(document.querySelector<HTMLElement>('[data-rm-gate-free]')!.dir).toBe('rtl');
  });
});
