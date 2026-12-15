/**
 * @module tests/newsroom/translate/glossary.test
 * @description The glossary built from the real dictionaries and the site's
 * Swedish section titles (US-0508, U3: BR1.2, NFR1.3, security-design §1).
 */

import { describe, expect, it } from 'vitest';

import { buildGlossary, glossaryLines, glossaryText, sectionTitleEntries } from '../../../scripts/newsroom/translate/glossary.js';
import { localizedSectionTitle } from '../../../scripts/render-lib/section-title-i18n.js';

describe('buildGlossary', () => {
  it('holds party, committee and political terms with their Swedish names', () => {
    const glossary = new Map(buildGlossary().map((entry) => [entry.english, entry.swedish]));
    expect(glossary.get('Social Democrats')).toEqual(['Socialdemokraterna']);
    expect(glossary.get('Committee on Finance')).toEqual(['finansutskottet']);
    expect(glossary.get('rejection')).toContain('avslag');
  });

  it('uses the current names of the climate ministry and the regions', () => {
    const glossary = new Map(buildGlossary().map((entry) => [entry.english, entry.swedish]));
    expect(glossary.get('Ministry of Climate and Enterprise')).toEqual(['klimat- och näringslivsdepartementet']);
    expect(glossary.get('county council')).toEqual(['region']);
  });

  it('lists an English term once, with every Swedish form it has', () => {
    const entries = buildGlossary();
    expect(new Set(entries.map((entry) => entry.english)).size).toBe(entries.length);
    const shared = buildGlossary([
      ['svar', { en: 'answer', sv: 'svar' }],
      ['avslag', { en: 'rejection', sv: 'avslag' }],
      ['genmäle', { en: 'answer', sv: 'genmäle' }],
      ['svaret', { en: 'answer', sv: 'svar' }],
    ]);
    expect(glossaryLines(shared)).toBe('answer = svar / genmäle\nrejection = avslag');
  });
});

describe('sectionTitleEntries', () => {
  const titles = new Map(sectionTitleEntries().map((entry) => [entry.english, entry.swedish]));

  it('lists the titles the aggregator gives its own files, as the site writes them in Swedish', () => {
    expect(titles.get('What Happened')).toEqual(['Vad som hände']);
    expect(titles.get('Why It Matters')).toEqual(['Varför det spelar roll']);
    expect(titles.get('Key Findings')).toEqual(['Nyckelfynd']);
    expect(titles.get('Wildcards & Black Swans')).toEqual(['Jokrar och svarta svanar']);
    expect(titles.get('Cycle Trajectory')).toEqual(['Valcykelns utveckling']);
  });

  it('leaves out a title whose Swedish text equals the English one', () => {
    expect(localizedSectionTitle('swot-analysis', 'sv')).toBeDefined();
    for (const [english, swedish] of titles) expect(swedish).not.toContain(english);
    const resolve = (slug: string): string | undefined => (slug === 'what-happened' ? 'Vad som hände' : 'Key Findings');
    const entries = sectionTitleEntries(['executive-brief.md', 'intelligence-assessment.md'], resolve);
    expect(entries).toEqual([{ english: 'What Happened', swedish: ['Vad som hände'] }]);
  });

  it('leaves out a title without a Swedish form, and a title it has already listed', () => {
    const resolve = (slug: string): string | undefined => (slug === 'stakeholder-perspectives' ? 'Intressenter' : undefined);
    const files = ['stakeholder-perspectives.md', 'stakeholder-impact.md', 'risk-assessment.md'];
    expect(sectionTitleEntries(files, resolve)).toEqual([{ english: 'Stakeholder Perspectives', swedish: ['Intressenter'] }]);
  });
});

describe('glossaryText', () => {
  it('is the same text every time, with the terms first and the section titles after', () => {
    const text = glossaryText();
    expect(glossaryText()).toBe(text);
    expect(text.indexOf('Committee on Finance = ')).toBeGreaterThan(-1);
    expect(text.indexOf('What Happened = ')).toBeGreaterThan(text.indexOf('Committee on Finance = '));
  });
});
