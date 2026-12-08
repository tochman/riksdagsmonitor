/**
 * @module supabase/functions/_shared/briefings/parse
 * @description Reads and checks the maintainer's briefing file (unit U7)
 * before anything is published. The file is Markdown with front matter for
 * the two titles, then the English body after `<!-- en -->` and the Swedish
 * body after `<!-- sv -->`:
 *
 * ```
 * ---
 * title_en: Budget week
 * title_sv: Budgetveckan
 * ---
 * <!-- en -->
 * The budget passed ...
 * <!-- sv -->
 * Budgeten klubbades ...
 * ```
 *
 * The week (`YYYY-Www`, ISO 8601) comes from the command line. Any problem
 * is reported with the field it concerns (`week`, `front_matter`,
 * `title_en`, `title_sv`, `body_en`, `body_sv`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { BriefingDraft } from './store.ts';

export type BriefingField = 'week' | 'front_matter' | 'title_en' | 'title_sv' | 'body_en' | 'body_sv';

export type ParseResult = { ok: true; value: BriefingDraft } | { ok: false; field: BriefingField; message: string };

/** Longest title accepted; it goes into the email subject. */
export const MAX_TITLE_LENGTH = 200;

const ISO_WEEK = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;
const FRONT_MATTER = /^---\n([\s\S]*?)\n---(?:\n|$)/;
const BODY_MARKER = /^<!--\s*(en|sv)\s*-->\s*$/gm;

export function isIsoWeek(value: string): boolean {
  return ISO_WEEK.test(value);
}

function unquote(value: string): string {
  const trimmed = value.trim();
  const quoted = trimmed.length >= 2 && (trimmed[0] === '"' || trimmed[0] === "'") && trimmed.at(-1) === trimmed[0];
  return quoted ? trimmed.slice(1, -1) : trimmed;
}

/** `key: value` lines; the value may be quoted and may contain colons. */
function parseFrontMatter(block: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const line of block.split('\n')) {
    const separator = line.indexOf(':');
    if (separator <= 0) continue;
    fields.set(line.slice(0, separator).trim(), unquote(line.slice(separator + 1)));
  }
  return fields;
}

/** The text after each language marker, up to the next marker. */
function parseBodies(content: string): Map<string, string> {
  const markers = [...content.matchAll(BODY_MARKER)];
  const bodies = new Map<string, string>();
  markers.forEach((marker, position) => {
    const start = marker.index + marker[0].length;
    const end = markers[position + 1]?.index ?? content.length;
    bodies.set(marker[1], content.slice(start, end).trim());
  });
  return bodies;
}

function fail(field: BriefingField, message: string): ParseResult {
  return { ok: false, field, message };
}

export function parseBriefing(markdown: string, week: string): ParseResult {
  if (!isIsoWeek(week)) return fail('week', `week must look like 2026-W50 (got "${week}")`);
  const source = markdown.replace(/\r\n?/g, '\n').replace(/^\u{FEFF}/u, '');
  const frontMatter = FRONT_MATTER.exec(source);
  if (!frontMatter) return fail('front_matter', 'the file must start with front matter between --- lines');
  const fields = parseFrontMatter(frontMatter[1]);
  const titles: Record<'title_en' | 'title_sv', string> = { title_en: '', title_sv: '' };
  for (const field of ['title_en', 'title_sv'] as const) {
    const title = fields.get(field) ?? '';
    if (title === '') return fail(field, `${field} is missing or empty`);
    if (title.length > MAX_TITLE_LENGTH) return fail(field, `${field} is longer than ${MAX_TITLE_LENGTH} characters`);
    titles[field] = title;
  }
  const bodies = parseBodies(source.slice(frontMatter[0].length));
  for (const language of ['en', 'sv'] as const) {
    if (!bodies.get(language)) return fail(`body_${language}`, `the ${language === 'en' ? 'English' : 'Swedish'} body after <!-- ${language} --> is missing or empty`);
  }
  return {
    ok: true,
    value: { week, titleEn: titles.title_en, titleSv: titles.title_sv, bodyEn: bodies.get('en') ?? '', bodySv: bodies.get('sv') ?? '' },
  };
}
