/**
 * @module tests/generate-news-indexes/orchestrator-integration
 * @description Split from `tests/generate-news-indexes.test.ts` (924 lines)
 * per Hack23/riksdagsmonitor#2624 — see PR description for the full
 * source-line mapping table.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Language } from '../../scripts/types/language.js';
import type { ArticleCategory } from '../../scripts/types/article.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NEWS_DIR = path.join(__dirname, '..', '..', 'news');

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

import { beforeAll } from 'vitest';

describe('generateAllIndexes', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

    // Run generateAllIndexes() once for all tests in this block.
    // Scanning 4000+ articles per test causes timeouts on slower CI (nightly Node).
    // This mirrors the beforeAll pattern used by the "Phase 2 UI features" block below.
    let result: ReturnType<GenerateNewsIndexesModule['generateAllIndexes']>;
    let enContent: string;
    /** Every path the generator tried to write, in order. */
    const writtenPaths: string[] = [];

    beforeAll(async () => {
      // Capture the generated HTML instead of rewriting the tracked
      // news/index.html file in the working tree.
      const written = new Map<string, string>();
      const spy = vi.spyOn(fs, 'writeFileSync').mockImplementation((file, data) => {
        const key = String(file);
        writtenPaths.push(key);
        written.set(key, String(data));
      });
      try {
        const localModule = await import('../../scripts/generate-news-indexes.js') as unknown as GenerateNewsIndexesModule;
        result = localModule.generateAllIndexes();
      } finally {
        spy.mockRestore();
      }
      enContent = written.get(path.join(NEWS_DIR, 'index.html')) ?? '';
    }, 60_000);

    it('should return result object with success status', () => {
      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('successCount');
      expect(result).toHaveProperty('errorCount');
      expect(result).toHaveProperty('articles');
    });

    it('should generate indexes successfully', () => {
      // Should generate at least some index files successfully
      expect(result.successCount).toBeGreaterThan(0);
    });

    it('should write exactly one list page, news/index.html (no per-language index files)', () => {
      expect(writtenPaths).toEqual([path.join(NEWS_DIR, 'index.html')]);
      expect(result.successCount).toBe(1);
      expect(result.errorCount).toBe(0);
      expect(enContent).toContain('<!DOCTYPE html>');
    });

    it('should return scanned articles grouped by the two build languages', () => {
      expect(Object.keys(result.articles).sort()).toEqual(['en', 'sv']);
    });

    it('should include domain-specific keywords in generated indexes', () => {
      // English should have political terms in keywords
      expect(enContent).toContain('committee reports');
      expect(enContent).toContain('government bills');
      expect(enContent).toContain('parliamentary votes');
    });

    it('should embed both English and Swedish articles in the single list page', () => {
      expect(enContent).toMatch(/"slug": "[^"]+-en\.html"/);
      expect(enContent).toMatch(/"slug": "[^"]+-sv\.html"/);
    });

    it('should include the English Schema.org WebSite description', () => {
      // Unified chrome serialises JSON-LD via `JSON.stringify(blob)` with no
      // pretty-print, so `@type` keys have no space after the colon.
      expect(enContent).toContain('"inLanguage":"en"');
    });

    it('should include publisher and about in Schema.org ItemList articles', () => {
      // Publisher should be in the schema
      expect(enContent).toContain('"publisher"');
      expect(enContent).toContain('"Hack23 AB"');
      // About should reference Riksdag as GovernmentOrganization
      expect(enContent).toContain('"GovernmentOrganization"');
      expect(enContent).toContain('"Riksdag"');
    });

    it('should include search input with id and aria-label', () => {
      expect(enContent).toContain('id="search-input"');
      expect(enContent).toContain('type="search"');
      // aria-label present (non-empty) and autocomplete disabled, order-independent
      expect(enContent).toMatch(/aria-label="[^"]+"/);
      expect(enContent).toMatch(/autocomplete="off"/);
    });

    it('should include load-more button and article counter', () => {
      expect(enContent).toContain('id="load-more-btn"');
      expect(enContent).toContain('id="article-counter"');
      expect(enContent).toContain('aria-live="polite"');
      // load-more must use addEventListener, not an inline onclick handler
      expect(enContent).not.toContain('onclick="loadMore()"');
      expect(enContent).toMatch(/addEventListener\s*\(\s*['"]click['"]\s*,\s*loadMore\s*\)/);
    });

    it('should include PAGE_SIZE and pagination logic', () => {
      expect(enContent).toContain('PAGE_SIZE');
      expect(enContent).toContain('loadMore()');
      expect(enContent).toContain('visibleCount');
    });

    it('should include readURLParams and updateURL for URL state management', () => {
      expect(enContent).toContain('readURLParams()');
      expect(enContent).toContain('updateURL()');
      expect(enContent).toContain('URLSearchParams');
    });

    it('should not include conflicting DOMContentLoaded content loader', () => {
      // The old dynamic content loader must not be present (it could overwrite pagination state)
      expect(enContent).not.toContain("document.addEventListener('DOMContentLoaded'");
      // #no-articles is the intentional empty-state element for "no articles at all"
      expect(enContent).toContain('id="no-articles"');
      // renderPage() must distinguish articles.length === 0 from filteredArticles.length === 0
      expect(enContent).toContain('articles.length === 0');
    });

    it('should include esc() helper and apply it to article fields in buildArticleCard', () => {
      // esc() helper must be present to prevent XSS via innerHTML
      expect(enContent).toContain('function esc(');
      expect(enContent).toContain('.replace(/&/g,');
      // safeHref() must be present and used for href to prevent javascript: XSS
      expect(enContent).toContain('function safeHref(');
      expect(enContent).toContain('safeHref(article.slug)');
      // article fields must be escaped when interpolated
      expect(enContent).toContain('esc(article.title)');
      expect(enContent).toContain('esc(article.excerpt)');
      // Since US-0405 U4 the list items show no tags (the news board has
      // none), so the only other interpolated field is the language code.
      expect(enContent).toContain('esc(article.lang.toUpperCase())');
    });

    it('should include AI-Disrupted News Generation section', () => {
      expect(enContent).toContain('ai-newsroom-section');
      expect(enContent).toContain('AI-Disrupted News Generation');
      // US-0405 U9: the text was rewritten for the copy rules (no "political intelligence", no "OSINT").
      expect(enContent).toContain('news is written by AI');
    });

    it('should tag the AI newsroom section for browser translation', () => {
      expect(enContent).toContain('data-i18n="news.aiNewsroomTitle"');
      expect(enContent).toContain('data-i18n="news.aiNewsroomText"');
    });

    it('should include app version marker', () => {
      // News-index emits an HTML-comment app-version marker immediately after
      // the AI-newsroom section. Format: `<!-- app-version: v0.0.0 -->`.
      expect(enContent).toMatch(/<!-- app-version: v\d+\.\d+\.\d+ -->/);
    });

    it('should include the Direction A frame footer (parity with article + sitemap + PI)', () => {
      expect(enContent).toContain('data-rm-frame="footer"');
      expect(enContent).toContain('>Open data</a>');
      // The source-code link points at the repository.
      expect(enContent).toContain('https://github.com/Hack23/riksdagsmonitor');
    });

    it('should include the Direction A frame header with the theme switch', () => {
      expect(enContent).toContain('data-rm-frame="header"');
      expect(enContent).toContain('id="theme-toggle"');
      expect(enContent).toContain('data-rm-theme-switch');
      expect(enContent).not.toContain('class="theme-toggle-btn"');
      // The news list is the current section.
      expect(enContent).toMatch(/data-rm-frame-item="news"[^>]*aria-current="page"/);
      // Browser-filled language picker slot (replaces the <details> switcher).
      expect(enContent).toContain('<span class="rm-lang-picker-slot" data-rm-language-slot>');
      expect(enContent).not.toContain('class="rm-lang-switcher"');
      expect(enContent).toContain('/src/browser/i18n-entry.ts');
    });

    it('should include the anti-flash inline theme bootstrap in <head>', () => {
      expect(enContent).toContain("'riksdagsmonitor-theme'");
      expect(enContent).toContain("document.documentElement.setAttribute('data-theme'");
    });

    it('should emit Organization + WebSite + ItemList + BreadcrumbList JSON-LD', () => {
      expect(enContent).toContain('"@type":"Organization"');
      expect(enContent).toContain('"@type":"WebSite"');
      expect(enContent).toContain('"@type":"ItemList"');
      expect(enContent).toContain('"@type":"BreadcrumbList"');
      // SearchAction (Sitelinks Searchbox) is preserved on the WebSite blob.
      expect(enContent).toContain('"@type":"SearchAction"');
    });

  // Phase 2 UI features (filter bar, recency, skeletons, RTL) was extracted
  // to `tests/generate-news-indexes/template/phase2-ui-features.test.ts` per
  // Hack23/riksdagsmonitor#2624 — keeps this orchestrator spine ≤ 400 lines.
});
