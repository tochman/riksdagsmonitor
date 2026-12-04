/**
 * @module generate-news-indexes/constants/language-flags
 * @description Per-language flag emojis and "Available in" translations
 * used by the language badges and cross-language switcher.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** Language flags mapping for badges */
export const LANGUAGE_FLAGS: Record<string, string> = {
  en: '🇬🇧', sv: '🇸🇪'
};

/** "Available in" translations for each language */
export const AVAILABLE_IN_TRANSLATIONS: Record<string, string> = {
  en: 'Available in', sv: 'Tillgänglig på'
};
