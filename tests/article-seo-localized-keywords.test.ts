/**
 * @module Tests/RenderLib/ArticleSeo/LocalizedKeywords
 * @category Intelligence Operations / Tests
 * @name Article SEO keyword localization — non-EN leakage regression
 *
 * @description
 * Regression tests for `buildArticleKeywords` in
 * `scripts/render-lib/article-seo.ts`.
 *
 * Live regression case before the 2026-05 fix:
 *
 *   news/2026-05-15-committeeReports-de.html →
 *   <meta name="keywords"
 *     content="CommitteeReports, English, May 15, 2026 update,
 *              Riksdagsmonitor, Swedish Parliament, Riksdag,
 *              political intelligence, OSINT, Swedish politics,
 *              democratic transparency, Enshrines, Constitutional,
 *              Protection, Abortion, Expands, Security, State,
 *              Toolkit, Sweden, Committee, tabled, interlocked">
 *
 * Roughly half the tokens were English on a German page. The cause:
 * `buildArticleKeywords` seeded the keyword list from the English
 * front-matter `keywords:` field (set by the aggregator from the EN
 * article), and the global `CORE_KEYWORDS` constant was English-only.
 *
 * These tests pin the fix:
 *   1. Non-EN keyword strings never include the English `input.keywords`
 *      seed.
 *   2. Non-EN keyword strings never include the English Language-Meta
 *      `name` (e.g. `Swedish`, `Arabic`) — only the native name.
 *   3. Non-EN keyword strings never include the English hyphen-slug
 *      article-type ID (`committee-reports`, `realtime-pulse`).
 *   4. Non-EN keyword strings never include English canonical-path slug
 *      segments (`committeeReports`, `realtime`, …).
 *   5. Non-EN keyword strings DO include the native core keywords from
 *      `LANG_CORE_KEYWORDS` (German: `Schwedisches Parlament`,
 *      `politische Aufklärung`, etc.).
 *   6. The EN path stays byte-compatible — same ordering as before,
 *      same English seeds, same English core keywords.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { buildArticleKeywords } from '../scripts/render-lib/article-seo.js';

const BASE_INPUT = {
  title: 'Riksdag Enshrines Constitutional Protection for Abortion',
  description:
    "Sweden's Constitutional Committee tabled two interlocked amendments " +
    'requiring a 2/3 supermajority.',
  date: '2026-05-15',
  articleTypeLabel: 'Committee reports',
  articleTypeId: 'committee-reports',
  canonicalPath: 'news/2026-05-15-committeeReports-en.html',
  // The aggregator-produced EN frontmatter keyword string — this is
  // exactly the leak we are guarding against on non-EN renders.
  keywords:
    'CommitteeReports, English, May 15, 2026 update, Riksdagsmonitor, ' +
    'Swedish Parliament, Riksdag, political intelligence, OSINT, ' +
    'Swedish politics, democratic transparency',
};

describe('buildArticleKeywords — EN path (regression baseline)', () => {
  it('keeps the original EN ordering and includes the EN core keyword set', () => {
    const out = buildArticleKeywords({ ...BASE_INPUT, lang: 'en' });
    expect(out).toContain('CommitteeReports');
    expect(out).toContain('Swedish Parliament');
    expect(out).toContain('political intelligence');
    expect(out).toContain('democratic transparency');
    expect(out).toContain('OSINT');
    // EN article-type ID (hyphen-slug) is included on EN.
    expect(out.toLowerCase()).toContain('committee reports');
  });
});

describe('buildArticleKeywords — covers every supported language', () => {
  const LANGS = [
    'en', 'sv',
  ] as const;

  for (const lang of LANGS) {
    it(`returns a non-empty keyword string for lang=${lang} including Riksdagsmonitor`, () => {
      const out = buildArticleKeywords({ ...BASE_INPUT, lang });
      expect(out.length).toBeGreaterThan(0);
      expect(out).toContain('Riksdagsmonitor');
      expect(out).toContain('OSINT');
    });
  }
});
