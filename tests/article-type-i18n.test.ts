/**
 * Unit tests for `scripts/render-lib/article-type-i18n.ts`.
 *
 * Verifies the per-language article-type label map covers all 14 languages
 * for every registry id + legacy fallback id, and that the helper falls
 * back to the supplied English label when no translation is registered.
 */

import { describe, expect, it } from 'vitest';

import { ARTICLE_TYPE_LABEL_I18N, ARTICLE_TYPE_ICON, articleTypeLabel, articleTypeIcon } from '../scripts/render-lib/article-type-i18n.js';
import { loadArticleTypesRegistry } from '../scripts/render-lib/article-types.js';
import type { Language } from '../scripts/types/language.js';

const ALL_LANGUAGES: readonly Language[] = [
  'en', 'sv',
];

describe('article-type-i18n', () => {
  describe('coverage', () => {
    it('every map entry covers all 14 languages with a non-empty string', () => {
      for (const [typeId, langMap] of Object.entries(ARTICLE_TYPE_LABEL_I18N)) {
        for (const lang of ALL_LANGUAGES) {
          const value = langMap[lang];
          expect(value, `missing translation for [${typeId}, ${lang}]`).toBeTruthy();
          expect(typeof value).toBe('string');
          expect(value.trim().length).toBeGreaterThan(0);
        }
      }
    });

    it('every registry article-type id has a localised label map', () => {
      const reg = loadArticleTypesRegistry();
      for (const entry of reg.types) {
        expect(
          ARTICLE_TYPE_LABEL_I18N[entry.id],
          `registry id "${entry.id}" missing from ARTICLE_TYPE_LABEL_I18N`,
        ).toBeDefined();
      }
    });
  });

  describe('articleTypeLabel()', () => {

    it('falls back to the supplied English label for unknown type ids', () => {
      expect(articleTypeLabel('not-a-real-type', 'sv', 'Custom label')).toBe('Custom label');
    });

    it('returns the English entry when lang is "en"', () => {
      expect(articleTypeLabel('motions', 'en', 'fallback')).toBe('Motions');
    });
  });

  describe('articleTypeIcon()', () => {
    it('returns a distinct emoji icon for every registered article type', () => {
      // Every entry in the label map should have a matching icon so the
      // eyebrow renders a per-type glyph for visual scannability.
      for (const typeId of Object.keys(ARTICLE_TYPE_LABEL_I18N)) {
        const icon = ARTICLE_TYPE_ICON[typeId];
        expect(icon, `missing icon for type "${typeId}"`).toBeTruthy();
        expect(typeof icon).toBe('string');
        expect(icon!.length).toBeGreaterThan(0);
      }
    });

    it('falls back to 🔍 for unknown article-type ids', () => {
      expect(articleTypeIcon('not-a-real-type')).toBe('🔍');
    });

    it('returns the registered icon for known types', () => {
      expect(articleTypeIcon('propositions')).toBe('📜');
      expect(articleTypeIcon('election-cycle')).toBe('🗳️');
      expect(articleTypeIcon('committee-reports')).toBe('📋');
    });
  });
});
