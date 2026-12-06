/**
 * @module supabase/functions/_shared/notify/escape
 * @description HTML escaping and the shared email layout (unit U7). Every
 * value a template inserts into HTML goes through {@link escapeHtml}; links
 * are kept only for `https` addresses ({@link httpsUrl}); subjects are made
 * one line ({@link oneLine}). The layout is plain semantic HTML with no
 * styles or scripts, so it reads the same in every mail client and in
 * plain text.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** What a template returns: the subject and both parts of the email. */
export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export type EmailLanguage = 'en' | 'sv';

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes `& < > " '` so a value is text in HTML, in content and in attributes. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

/** One line of text: control characters (CR, LF, tabs) become spaces, runs collapse. */
export function oneLine(value: string): string {
  let result = '';
  for (const character of value) {
    const code = character.charCodeAt(0);
    result += code <= 0x1f || code === 0x7f ? ' ' : character;
  }
  return result.replace(/\s+/g, ' ').trim();
}

/** The address when it is an absolute `https` URL; otherwise `null` (never linked). */
export function httpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** An `<a>` with an escaped address and text. */
export function link(href: string, text: string): string {
  return `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;
}

/**
 * The email document: the escaped subject as title, the body, and the
 * footer after a rule. `bodyHtml` and `footerHtml` must already be escaped.
 */
export function emailDocument(language: EmailLanguage, subject: string, bodyHtml: string, footerHtml: string): string {
  return [
    '<!DOCTYPE html>',
    `<html lang="${language}">`,
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(subject)}</title></head>`,
    '<body>',
    bodyHtml,
    '<hr>',
    `<footer>${footerHtml}</footer>`,
    '</body>',
    '</html>',
  ].join('\n');
}

/** The account page every footer links to. */
export function accountUrl(siteOrigin: string): string {
  return `${siteOrigin}/account/`;
}
