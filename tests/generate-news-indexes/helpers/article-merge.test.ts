/**
 * @module tests/generate-news-indexes/helpers/article-merge
 * @description Split from `tests/generate-news-indexes.test.ts` (924 lines)
 * per Hack23/riksdagsmonitor#2624 — see PR description for the full
 * source-line mapping table.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Language } from '../../../scripts/types/language.js';
import type { ArticleCategory } from '../../../scripts/types/article.js';

/** Parsed article metadata */
interface ArticleMetadata {
  readonly slug: string;
  readonly lang: Language;
  readonly title: string;
  readonly description: string;
  readonly date: string;
  readonly type: ArticleCategory;
  readonly topics: readonly string[];
  readonly tags: readonly string[];
}

/** Articles grouped by language */
type ArticlesByLanguage = Record<Language, ArticleMetadata[]>;

/** Index generation result */
interface IndexGenerationResult {
  readonly success: boolean;
  readonly successCount: number;
  readonly errorCount: number;
  readonly articles: ArticlesByLanguage;
}

/** Shape of the dynamically imported module */
interface GenerateNewsIndexesModule {
  readonly parseArticleMetadata: (filePath: string) => ArticleMetadata | null;
  readonly scanNewsArticles: () => ArticlesByLanguage;
  readonly generateAllIndexes: () => IndexGenerationResult;
}


import { generateIndexHTML } from '../../../scripts/generate-news-indexes/template.js';
import type { NewsArticleMetadata } from '../../../scripts/generate-news-indexes/types.js';
import { renderFaqSection } from '../../../scripts/generate-news-indexes/template/page-sections.js';

describe('scanNewsArticles', { timeout: 60000 }, () => {
  let module: GenerateNewsIndexesModule;

  beforeEach(async () => {
    module = await import('../../../scripts/generate-news-indexes.js') as unknown as GenerateNewsIndexesModule;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

    it('should return object with exactly the en and sv language keys', () => {
      const articles = module.scanNewsArticles();

      expect(typeof articles).toBe('object');
      expect(Object.keys(articles).sort()).toEqual(['en', 'sv']);
    });

    it('should return arrays for each language', () => {
      const articles = module.scanNewsArticles();
      Object.values(articles).forEach(langArticles => {
        expect(Array.isArray(langArticles)).toBe(true);
      });
    });

    it('should sort articles by date descending', () => {
      const articles = module.scanNewsArticles();

      Object.values(articles).forEach(langArticles => {
        if (langArticles.length >= 2) {
          for (let i = 0; i < langArticles.length - 1; i++) {
            const dateA = new Date(langArticles[i]!.date);
            const dateB = new Date(langArticles[i + 1]!.date);
            expect(dateA.getTime()).toBeGreaterThanOrEqual(dateB.getTime());
          }
        }
      });
    });
});

// ---------------------------------------------------------------------------
// SEO features at template render time (FAQ JSON-LD, visible FAQ, crawler-
// visible <details> article list)
// ---------------------------------------------------------------------------

describe('generate-news-indexes/template — SEO features', () => {
  const mockArticles: NewsArticleMetadata[] = Array.from({ length: 15 }, (_, i) => ({
    slug: `2026-05-${String(i + 1).padStart(2, '0')}-test-en.html`,
    lang: 'en',
    title: `Test Article ${i + 1}`,
    description: `Description ${i + 1}`,
    date: `2026-05-${String(15 - i).padStart(2, '0')}`,
    type: 'analysis',
    topics: ['parliament'],
    tags: ['test'],
  } as NewsArticleMetadata));

  it('emits FAQPage JSON-LD', () => {
    const html = generateIndexHTML(mockArticles);
    expect(html).toContain('"@type":"FAQPage"');
  });

  it('emits a visible FAQ section with localised heading', () => {
    const html = generateIndexHTML(mockArticles);
    expect(html).toContain('id="news-faq-heading"');
    expect(html).toContain('Frequently Asked Questions');
    expect(html).toContain('<details class="news-faq-item">');
  });

  it('localises the FAQ section heading for Swedish', () => {
    const html = renderFaqSection('sv', [{ question: 'Q?', answer: 'A.' }]);
    expect(html).toContain('Vanliga frågor');
  });

  it('emits a crawler-visible article list as a collapsible <details> block', () => {
    const html = generateIndexHTML(mockArticles);
    expect(html).toContain('class="seo-article-list"');
    expect(html).toContain('id="seo-article-list-heading"');
    expect(html).toContain('<details class="seo-article-list"');
  });

  it('does NOT use inline positioning styles on the article list', () => {
    const html = generateIndexHTML(mockArticles);
    // Ensure no inline absolute positioning on the seo list section
    expect(html).not.toMatch(/class="seo-article-list[^"]*"[^>]*style="/);
  });
});
