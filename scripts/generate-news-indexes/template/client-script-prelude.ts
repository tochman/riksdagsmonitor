/**
 * @module generate-news-indexes/template/client-script-prelude
 * @description Constants that open the news list's inline script.
 *
 * The page holds every English and Swedish article. The inline script picks
 * the interface language the head script put on `<html data-rm-lang>`,
 * keeps the articles in that language and labels the list with
 * {@link UI_LABELS} for it. Languages without articles get the empty state.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LANGUAGE_FLAGS } from '../constants.js';
import type { ArticleDisplayData } from '../types.js';

const LOCALES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'browser', 'i18n', 'locales');

export interface PreludeInput {
  readonly displayData: readonly ArticleDisplayData[];
}

interface NewsLocale {
  readonly news: {
    readonly filters: Readonly<Record<'prospective' | 'retrospective' | 'analysis' | 'breaking', string>>;
    readonly i18n: { readonly loadMore: string; readonly showing: string | Readonly<Record<string, string>> };
    readonly recency: Readonly<Record<string, string>>;
    readonly availableIn: string;
  };
}

export interface ListLabels {
  readonly loadMore: string;
  readonly showing: string | Readonly<Record<string, string>>;
  readonly availableIn: string;
  readonly recency: Readonly<Record<string, string>>;
  readonly types: Readonly<Record<string, string>>;
  readonly locale: string;
  readonly rtl: boolean;
}

/** i18next `{{x}}` → the runtime's `{x}` placeholders. */
const singleBraces = (s: string): string => s.replace(/\{\{(\w+)\}\}/g, '{$1}');

/** Labels the inline list script needs, for every interface language. */
export function buildListLabels(): Record<string, ListLabels> {
  const out: Record<string, ListLabels> = {};
  for (const file of fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json')).sort()) {
    const lang = file.replace(/\.json$/, '');
    const { news } = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8')) as NewsLocale;
    const showing = typeof news.i18n.showing === 'string'
      ? singleBraces(news.i18n.showing)
      : Object.fromEntries(Object.entries(news.i18n.showing).map(([k, v]) => [k, singleBraces(v)]));
    out[lang] = {
      loadMore: news.i18n.loadMore,
      showing,
      availableIn: news.availableIn,
      recency: news.recency,
      types: {
        prospective: news.filters.prospective,
        retrospective: news.filters.retrospective,
        analysis: news.filters.analysis,
        breaking: news.filters.breaking,
      },
      locale: lang === 'no' ? 'nb' : lang,
      rtl: lang === 'ar' || lang === 'he',
    };
  }
  return out;
}

export function buildPrelude({ displayData }: PreludeInput): string {
  // </ → <\/ escape in the articles JSON prevents premature </script> termination.
  const articlesJson = JSON.stringify(displayData, null, 2).replace(/<\//g, '<\\/');
  const labelsJson = JSON.stringify(buildListLabels()).replace(/<\//g, '<\\/');

  return `    // Language flags mapping (shared with server-side)
    const LANGUAGE_FLAGS = ${JSON.stringify(LANGUAGE_FLAGS)};

    // List labels per interface language
    const UI_LABELS = ${labelsJson};
    const UI_LANG = (function () {
      var l = document.documentElement.getAttribute('data-rm-lang') || 'en';
      return Object.prototype.hasOwnProperty.call(UI_LABELS, l) ? l : 'en';
    })();
    const L = UI_LABELS[UI_LANG];

    // RTL page flag (used to set dir="ltr" on language badges)
    const IS_RTL = L.rtl;
    const AVAILABLE_IN_TEXT = L.availableIn;
    const i18nLoadMore = L.loadMore;
    const i18nShowingConfig = L.showing;
    const RECENCY_LABELS = L.recency;
    const typeLabels = L.types;
    const LOCALE_CODE = L.locale;

    // Every English and Swedish article - generated from news/ directory
    const ALL_ARTICLES = ${articlesJson};

    // Articles in the interface language (empty for languages without articles)
    const articles = ALL_ARTICLES.filter(function (a) { return a.lang === UI_LANG; });
    (function () {
      var metric = document.getElementById('news-metric-articles');
      if (metric) metric.textContent = articles.length.toLocaleString(LOCALE_CODE);
    })();`;
}
