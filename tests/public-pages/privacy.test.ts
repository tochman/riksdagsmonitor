/**
 * @module Tests/PublicPages/Privacy
 * @description The privacy page and its footer link (U4, US8.10: AC8.10.1).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import { generateContentPages, renderPrivacyPage } from '../../scripts/generate-content-pages/privacy.js';
import { buildFrameFooter } from '../../scripts/render-lib/chrome/footer.js';
import { fixturePath, tempDir } from './fixtures.js';

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('renderPrivacyPage', () => {
  it('says what the site keeps: email address, plan, status and saved searches', () => {
    const doc = parse(renderPrivacyPage('en'));
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    const what = text(doc.getElementById('what'));
    for (const item of ['email address', 'plan', 'status', 'saved searches']) expect(what).toContain(item);
    expect(text(doc.getElementById('what'))).toMatch(/card/i);
  });

  it('says why and for how long, and how to download or delete it', () => {
    const doc = parse(renderPrivacyPage('en'));
    expect(text(doc.getElementById('why'))).not.toBe('');
    expect(text(doc.getElementById('how-long'))).toMatch(/delete/i);
    expect(text(doc.getElementById('how-long'))).toMatch(/30 days/);
    for (const processor of ['Supabase', 'Stripe', 'Resend']) {
      expect(text(doc.getElementById('who'))).toContain(processor);
    }
    expect([...doc.querySelectorAll('nav.rm-toc a')].map((a) => a.getAttribute('href')))
      .toEqual(['#what', '#why', '#how-long', '#who', '#your-choices']);
    expect(doc.querySelector('#your-choices a')?.getAttribute('href')).toBe('account/index.html');
    expect(doc.querySelector('.rm-page.rm-page--long-text nav.rm-toc')).not.toBeNull();
    expect(doc.querySelectorAll('main [style]')).toHaveLength(0);
  });

  it('has a Swedish version in Swedish', () => {
    const doc = parse(renderPrivacyPage('sv'));
    expect(doc.documentElement.getAttribute('lang')).toBe('sv');
    expect(text(doc.getElementById('what'))).toContain('e-postadress');
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('privacy_sv.html');
  });
});

describe('privacy link', () => {
  it('is in the footer, and the generator writes both pages and the open-data list', () => {
    const footer = parse(buildFrameFooter({ lang: 'en', canonicalPath: 'news/index.html' }));
    const link = footer.querySelector('a[data-i18n="frame.footer.privacy"]');
    expect(link?.getAttribute('href')).toBe('../privacy.html');
    expect(footer.querySelector('a[data-i18n="frame.footer.openData"]')?.getAttribute('href')).toBe('../open-data/index.html');

    const out = tempDir('content');
    generateContentPages({ outDir: out, dataDir: fixturePath('cia-data'), buildDate: '2026-12-06' });
    expect(readFileSync(join(out, 'privacy.html'), 'utf8')).toContain('id="how-long"');
    expect(readFileSync(join(out, 'privacy_sv.html'), 'utf8')).toContain('lang="sv"');
    const openData = parse(readFileSync(join(out, 'open-data', 'index.html'), 'utf8'));
    expect([...openData.querySelectorAll('tbody a')].map((a) => a.getAttribute('href')))
      .toEqual(['../cia-data/party/distribution_party_momentum.csv', '../cia-data/view_riksdagen_party_summary_sample.csv']);
  });
});
