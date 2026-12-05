/**
 * @module tests/generate-news-indexes/template/phase2-ui-features
 * @description Split from `tests/generate-news-indexes.test.ts` (924 lines)
 * per Hack23/riksdagsmonitor#2624 — was the nested `Phase 2 UI features`
 * describe inside `generateAllIndexes`. Extracted so the orchestrator
 * spine fits the ≤ 400-line budget.
 */

import { describe, it, expect, beforeAll, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NEWS_DIR = path.join(__dirname, '..', '..', '..', 'news');

/** Per-language labels embedded in the client script (`const UI_LABELS = …`). */
interface UiLabels {
  readonly recency: Readonly<Record<string, string>>;
  readonly rtl: boolean;
}

/** Shape of the dynamically imported module (mirrors orchestrator-integration). */
interface GenerateNewsIndexesModule {
  readonly generateAllIndexes: () => unknown;
}

    describe('Phase 2 UI features', () => {
      // The news list is a single page (news/index.html) holding English
      // and Swedish articles; the browser translates the interface.
      let enContent: string;
      let uiLabels: Record<string, UiLabels>;

      beforeAll(async () => {
        // Generate once and capture the HTML instead of rewriting the
        // tracked news/index.html file in the working tree.
        const written = new Map<string, string>();
        const spy = vi.spyOn(fs, 'writeFileSync').mockImplementation((file, data) => {
          written.set(String(file), String(data));
        });
        try {
          const localModule = await import('../../../scripts/generate-news-indexes.js') as unknown as GenerateNewsIndexesModule;
          localModule.generateAllIndexes();
        } finally {
          spy.mockRestore();
        }
        enContent = written.get(path.join(NEWS_DIR, 'index.html')) ?? '';
        const m = enContent.match(/const UI_LABELS = (\{[\s\S]*?\});\n/);
        uiLabels = m ? JSON.parse(m[1]!) as Record<string, UiLabels> : {};
      }, 60_000);

      it('should include collapsible filter-bar-wrapper details element', () => {
        expect(enContent).toContain('class="filter-bar-wrapper"');
        expect(enContent).toContain('class="filter-bar-toggle"');
        expect(enContent).toContain('class="filter-bar"');
      });

      it('should include the clear-search button in the no-match state (U4, AC3.1.3)', () => {
        expect(enContent).toMatch(/<div id="no-results"[\s\S]*?id="clear-filters-btn"[\s\S]*?<\/div>/);
        expect(enContent).toContain('class="clear-filters-btn"');
        expect(enContent).toContain('Clear search');
      });

      it('should tag the clear-search label for browser translation', () => {
        expect(enContent).toContain('data-i18n="news.clearSearch"');
      });

      it('should include filter-active-count badge with aria-live', () => {
        expect(enContent).toContain('id="filter-active-count"');
        expect(enContent).toContain('aria-live="polite"');
      });

      it('should include article-card-skeleton elements in articles grid', () => {
        expect(enContent).toContain('class="article-card-skeleton"');
        expect(enContent).toContain('class="skeleton-line skeleton-meta"');
        expect(enContent).toContain('class="skeleton-line skeleton-title"');
        expect(enContent).toContain('class="skeleton-line skeleton-excerpt"');
        expect(enContent).toContain('class="skeleton-line skeleton-tags"');
      });

      it('should set aria-busy on articles grid initially for skeleton state', () => {
        expect(enContent).toContain('id="articles-grid"');
        expect(enContent).toContain('aria-busy="true"');
      });

      it('should include skeleton cards with aria-hidden for accessibility', () => {
        // Skeletons are decorative — must be hidden from AT.
        // Use a regex that tolerates attribute reordering / whitespace so the
        // assertion is not coupled to the generator's output formatting.
        // Since U4 the list is an `<ol>`, so each skeleton is an `<li>`.
        const skeletonWithAriaHidden = /<li\b[^>]*\bclass="[^"]*\barticle-card-skeleton\b[^"]*"[^>]*\baria-hidden="true"[^>]*>|<li\b[^>]*\baria-hidden="true"[^>]*\bclass="[^"]*\barticle-card-skeleton\b[^"]*"[^>]*>/;
        expect(enContent).toMatch(skeletonWithAriaHidden);
      });

      it('should include computeRecency function in client script', () => {
        expect(enContent).toContain('function computeRecency(');
        expect(enContent).toContain("return 'today'");
        expect(enContent).toContain("return 'this-week'");
        expect(enContent).toContain("return 'this-month'");
      });

      it('should include RECENCY_LABELS JSON blob in client script', () => {
        expect(enContent).toContain('const RECENCY_LABELS =');
        expect(enContent).toContain('"today"');
        expect(enContent).toContain('"this-week"');
        expect(enContent).toContain('"this-month"');
      });

      it('should localise recency labels for Swedish in UI_LABELS', () => {
        expect(uiLabels.sv?.recency).toEqual({
          today: 'Idag',
          'this-week': 'Denna vecka',
          'this-month': 'Denna månad',
        });
      });

      it('should include localizeRecency function in client script', () => {
        expect(enContent).toContain('function localizeRecency(');
      });

      it('should include recency-badge in article card builder', () => {
        expect(enContent).toContain('class="recency-badge"');
        expect(enContent).toContain('data-recency=');
      });

      it('should include data-date-recent attribute in article card builder', () => {
        expect(enContent).toContain('data-date-recent=');
      });

      it('should include updateFilterChrome function in client script', () => {
        expect(enContent).toContain('function updateFilterChrome(');
        // Since U4 the clear-search button sits inside #no-results, so it
        // shows exactly when nothing matches; the active-filter count no
        // longer toggles it.
        expect(enContent).not.toContain('clearBtn.hidden = activeCount === 0');
        expect(enContent).toContain('countBadge.hidden = activeCount === 0');
      });

      it('should include clearAllFilters function in client script', () => {
        expect(enContent).toContain('function clearAllFilters(');
      });

      it('should wire clear-filters button to clearAllFilters via onclick', () => {
        // Button calls clearAllFilters when clicked
        expect(enContent).toContain('clearAllFilters()');
      });

      it('should derive IS_RTL from the interface language and apply dir="ltr" to badges', () => {
        // The interface language is chosen in the browser, so the RTL flag
        // comes from the per-language UI labels (Arabic/Hebrew UI stays RTL).
        expect(enContent).toContain('const IS_RTL = L.rtl');
        expect(enContent).toContain(`const dirAttr = IS_RTL ? ' dir="ltr"' : '';`);
        expect(enContent).toMatch(/class="language-badge"\$\{dirAttr\}/);
        expect(uiLabels.ar?.rtl).toBe(true);
        expect(uiLabels.he?.rtl).toBe(true);
      });

      it('should mark English and Swedish interface labels as LTR', () => {
        expect(uiLabels.en?.rtl).toBe(false);
        expect(uiLabels.sv?.rtl).toBe(false);
      });

      it('should include filter-bar with all four filter groups', () => {
        // kind (checkboxes, U4), topic, sort, search — four filter groups
        expect(enContent).toContain('id="filter-kinds"');
        expect(enContent).toContain('id="filter-topic"');
        expect(enContent).toContain('id="filter-sort"');
        expect(enContent).toContain('id="search-input"');
      });
});
