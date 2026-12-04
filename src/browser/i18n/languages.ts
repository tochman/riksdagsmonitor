/**
 * @module I18n/Languages
 * @description Interface languages for the browser i18n layer and the rules
 * for picking one. The interface is offered in 14 languages; articles are
 * only published in English and Swedish ({@link CONTENT_LANGUAGES}).
 *
 * @license Apache-2.0
 */

export const SUPPORTED_LANGUAGES = [
  'en', 'sv', 'da', 'no', 'fi', 'de', 'fr', 'es', 'nl', 'ar', 'he', 'ja', 'ko', 'zh',
] as const;

export type UiLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** Languages articles are published in. */
export const CONTENT_LANGUAGES = ['en', 'sv'] as const;

export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number];

export interface LanguageInfo {
  readonly name: string;
  readonly nativeName: string;
  readonly flag: string;
  readonly dir: 'ltr' | 'rtl';
  /** BCP-47 tag for `hreflang` / `lang` (Norwegian is `nb`). */
  readonly hreflang: string;
}

export const LANGUAGE_INFO: Readonly<Record<UiLanguage, LanguageInfo>> = {
  en: { name: 'English', nativeName: 'English', flag: '🇬🇧', dir: 'ltr', hreflang: 'en' },
  sv: { name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪', dir: 'ltr', hreflang: 'sv' },
  da: { name: 'Danish', nativeName: 'Dansk', flag: '🇩🇰', dir: 'ltr', hreflang: 'da' },
  no: { name: 'Norwegian', nativeName: 'Norsk', flag: '🇳🇴', dir: 'ltr', hreflang: 'nb' },
  fi: { name: 'Finnish', nativeName: 'Suomi', flag: '🇫🇮', dir: 'ltr', hreflang: 'fi' },
  de: { name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', dir: 'ltr', hreflang: 'de' },
  fr: { name: 'French', nativeName: 'Français', flag: '🇫🇷', dir: 'ltr', hreflang: 'fr' },
  es: { name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', dir: 'ltr', hreflang: 'es' },
  nl: { name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱', dir: 'ltr', hreflang: 'nl' },
  ar: { name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', dir: 'rtl', hreflang: 'ar' },
  he: { name: 'Hebrew', nativeName: 'עברית', flag: '🇮🇱', dir: 'rtl', hreflang: 'he' },
  ja: { name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', dir: 'ltr', hreflang: 'ja' },
  ko: { name: 'Korean', nativeName: '한국어', flag: '🇰🇷', dir: 'ltr', hreflang: 'ko' },
  zh: { name: 'Chinese', nativeName: '中文', flag: '🇨🇳', dir: 'ltr', hreflang: 'zh' },
};

/** localStorage key for the visitor's chosen language. */
export const LANGUAGE_STORAGE_KEY = 'riksdagsmonitor-lang';

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Map a language tag such as `sv-SE`, `nb` or `zh-Hant` to a supported language, or `null`. */
export function normalizeLanguage(tag: string | null | undefined): UiLanguage | null {
  if (!tag) return null;
  let primary = tag.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  if (primary === 'nb' || primary === 'nn') primary = 'no';
  return isUiLanguage(primary) ? primary : null;
}

export interface LanguageSources {
  /** `location.search`, e.g. `?lang=de`. */
  readonly search: string;
  /** Saved choice from localStorage. */
  readonly stored: string | null;
  /** `navigator.languages`. */
  readonly browser: readonly string[];
}

/** Pick the interface language: `?lang=` → saved choice → browser language → English. */
export function resolveLanguage(sources: LanguageSources): UiLanguage {
  const fromQuery = normalizeLanguage(new URLSearchParams(sources.search).get('lang'));
  if (fromQuery) return fromQuery;
  const fromStorage = normalizeLanguage(sources.stored);
  if (fromStorage) return fromStorage;
  for (const tag of sources.browser) {
    const lang = normalizeLanguage(tag);
    if (lang) return lang;
  }
  return 'en';
}
