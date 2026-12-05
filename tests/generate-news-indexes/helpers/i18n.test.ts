/**
 * @module tests/generate-news-indexes/helpers/i18n
 * @description Split from `tests/generate-news-indexes.test.ts` (924 lines)
 * per Hack23/riksdagsmonitor#2624. Covers the localisation helpers exported
 * from `scripts/generate-news-indexes/template.ts`:
 * - generateHreflangTags (lines 788-812 in the original)
 * - generateRTLStyles    (lines 814-830)
 * - the empty state that replaced generateLanguageNotice (U4)
 *
 * Plus the build-language list contract (see the "language list" block at
 * the bottom). Articles are built in English and Swedish only.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import * as template from '../../../scripts/generate-news-indexes/template.js';
import {
  generateHreflangTags,
  generateIndexHTML,
  generateRTLStyles,
} from '../../../scripts/generate-news-indexes/template.js';

const LOCALES = join(process.cwd(), 'src', 'browser', 'i18n', 'locales');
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

// U4: the unused "available in English/Swedish" notice (template/language-notice.ts)
// is gone. The news list's empty state now tells readers in the 12 other
// languages that articles are written in English and Swedish (AC3.2.1).
describe('generate-news-indexes/template — no per-language notice', () => {
  const html = generateIndexHTML([]);

  it('no longer exports generateLanguageNotice', () => {
    expect((template as Record<string, unknown>).generateLanguageNotice).toBeUndefined();
  });

  it('renders the empty state instead of a language notice', () => {
    expect(html).not.toContain('language-notice');
    expect(html).toContain('id="no-articles"');
    expect(html).toContain('data-i18n="news.emptyLanguage.body"');
  });

  it.each(['da', 'no', 'fi', 'de', 'fr', 'es', 'nl', 'ar', 'he', 'ja', 'ko', 'zh'])(
    'has an empty-state text for every non-EN/SV language: %s',
    (lang) => {
      const locale = JSON.parse(readFileSync(join(LOCALES, `${lang}.json`), 'utf8')) as { news: { emptyLanguage: { body: string } } };
      expect(locale.news.emptyLanguage.body.length).toBeGreaterThan(0);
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
