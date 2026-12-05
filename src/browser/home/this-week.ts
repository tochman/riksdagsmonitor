/**
 * @module Home/ThisWeek
 * @description The language switch for the homepage's content (HomePage,
 * U4, US2.1). The generator writes the "This week in the chamber" list in
 * English and in Swedish; this shows the Swedish one for a Swedish
 * interface and the English one for every other language (articles exist
 * only in English and Swedish). It also points the "How a bill becomes law"
 * links at the Swedish lessons for Swedish.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** The content language for an interface language. */
export function contentLanguageFor(interfaceLanguage: string): 'en' | 'sv' {
  return interfaceLanguage === 'sv' ? 'sv' : 'en';
}

/** Show the list and lesson links for `interfaceLanguage`; returns the content language shown. */
export function showThisWeekFor(interfaceLanguage: string, root: ParentNode = document): 'en' | 'sv' {
  const lang = contentLanguageFor(interfaceLanguage);
  for (const list of root.querySelectorAll<HTMLElement>('[data-rm-this-week]')) {
    list.hidden = list.dataset.rmThisWeek !== lang;
  }
  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[data-rm-lesson-sv]')) {
    link.dataset.rmLessonEn ??= link.getAttribute('href') ?? '';
    const href = lang === 'sv' ? link.dataset.rmLessonSv : link.dataset.rmLessonEn;
    if (href) link.setAttribute('href', href);
  }
  return lang;
}
