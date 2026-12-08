/**
 * @module I18nEntry
 * @description Entry point for pages that only need the translation layer,
 * the language picker and the page frame: the news list, articles, the
 * sitemap and political-intelligence pages, Learn, privacy and open data.
 * On article pages it also shows the language note (U4, AC3.2.3).
 *
 * @license Apache-2.0
 */

import { initI18n } from './i18n/index.js';
import { initFrame } from './frame/index.js';
import { initArticleLanguageNote } from './news/article-language.js';

void initFrame();
void initI18n();
void initArticleLanguageNote();
