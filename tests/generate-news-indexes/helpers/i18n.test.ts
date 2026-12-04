/**
 * @module tests/generate-news-indexes/helpers/i18n
 * @description Split from `tests/generate-news-indexes.test.ts` (924 lines)
 * per Hack23/riksdagsmonitor#2624. Covers the localisation helpers exported
 * from `scripts/generate-news-indexes/template.ts`:
 * - generateHreflangTags (lines 788-812 in the original)
 * - generateRTLStyles    (lines 814-830)
 * - generateLanguageNotice (lines 832-880)
 *
 * Plus the build-language list contract (see the "language list" block at
 * the bottom). Articles are built in English and Swedish only.
 */

import { describe, it, expect } from 'vitest';

import {
  generateHreflangTags,
  generateRTLStyles,
  generateLanguageNotice,
} from '../../../scripts/generate-news-indexes/template.js';
import { LANGUAGES } from '../../../scripts/generate-news-indexes/constants/languages.js';

describe('generate-news-indexes/template — generateHreflangTags', () => {
  it('emits one <link rel="alternate"> per build language (en, sv) plus x-default', () => {
    const tags = generateHreflangTags();
    const linkCount = (tags.match(/rel="alternate"/g) ?? []).length;
    expect(linkCount).toBe(3);
  });

  it('includes x-default pointing to news/index.html', () => {
    const tags = generateHreflangTags();
    expect(tags).toContain('hreflang="x-default"');
    expect(tags).toContain('href="https://riksdagsmonitor.com/news/index.html"');
  });

  it('no longer emits alternates for languages that are not built (nb, de, ar)', () => {
    const tags = generateHreflangTags();
    expect(tags).not.toContain('hreflang="nb"');
    expect(tags).not.toContain('hreflang="de"');
    expect(tags).not.toContain('hreflang="ar"');
  });

  it('includes Swedish alternate link', () => {
    const tags = generateHreflangTags();
    expect(tags).toContain('hreflang="sv"');
  });
});

describe('generate-news-indexes/template — generateRTLStyles', () => {
  it('returns empty string for non-RTL pages', () => {
    expect(generateRTLStyles(false)).toBe('');
    expect(generateRTLStyles(undefined)).toBe('');
  });

  it('returns RTL styles for RTL pages', () => {
    const styles = generateRTLStyles(true);
    expect(styles).toContain('<style>');
    expect(styles).toContain('RTL');
  });

  it('RTL styles include direction-aware transforms', () => {
    const styles = generateRTLStyles(true);
    expect(styles).toContain('translateX');
  });
});

describe('generate-news-indexes/template — generateLanguageNotice', () => {
  it('returns empty string for unsupported language key', () => {
    expect(generateLanguageNotice('xx')).toBe('');
    expect(generateLanguageNotice('en')).toBe(''); // EN has no notice
  });

  it('returns a notice for Danish', () => {
    const notice = generateLanguageNotice('da');
    expect(notice).toContain('class="language-notice"');
    expect(notice).toContain('dansk');
  });

  it('returns a notice for Norwegian', () => {
    const notice = generateLanguageNotice('no');
    expect(notice).toContain('class="language-notice"');
    expect(notice).toContain('norsk');
  });

  it('returns a notice for Arabic with dir="ltr" on the EN badge', () => {
    const notice = generateLanguageNotice('ar');
    expect(notice).toContain('class="language-notice"');
    expect(notice).toContain('dir="ltr"');
  });

  it('returns a notice for Hebrew with dir="ltr" on the EN badge', () => {
    const notice = generateLanguageNotice('he');
    expect(notice).toContain('dir="ltr"');
  });

  it('notices for non-RTL languages do not include dir="ltr" on the badge', () => {
    const notice = generateLanguageNotice('fi');
    expect(notice).not.toContain('dir="ltr"');
  });

  it.each(['da', 'no', 'fi', 'de', 'fr', 'es', 'nl', 'ar', 'he', 'ja', 'ko', 'zh'])(
    'returns a non-empty notice for every non-EN/SV language: %s',
    (lang) => {
      const notice = generateLanguageNotice(lang);
      expect(notice.length).toBeGreaterThan(0);
      expect(notice).toContain('language-notice');
    },
  );
});

// ---------------------------------------------------------------------------
// SEO uplift: news-index template generates FAQ + collapsible archive list
// ---------------------------------------------------------------------------

// (note: generateIndexHTML is exercised in orchestrator-integration.test.ts;
// not re-imported here to avoid an unused-locals lint failure.)

// ---------------------------------------------------------------------------
// Single-source 14-language list contract (per Hack23/riksdagsmonitor#2624)
// ---------------------------------------------------------------------------

describe('generate-news-indexes/constants — build-language list', () => {
  it('exports exactly the 2 build languages, en and sv (single source of truth)', () => {
    const codes = Object.keys(LANGUAGES);
    expect(codes).toEqual(['en', 'sv']);
  });

  it('marks every build language as LTR (rtl flag absent or false)', () => {
    for (const code of Object.keys(LANGUAGES)) {
      expect(LANGUAGES[code as keyof typeof LANGUAGES]?.rtl ?? false).toBe(false);
    }
  });
});
