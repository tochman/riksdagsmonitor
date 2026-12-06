/**
 * @module supabase/functions/_shared/notify/templates/briefing
 * @description The weekly briefing email (unit U7, AC8.5.1): the English
 * issue with a link to the Swedish version in the members' area (a U8
 * page), and a footer saying why it was sent with a link to the account
 * page.
 *
 * The maintainer writes the body in a small Markdown subset, rendered here
 * without a dependency: `#`, `##` and `###` headings, `-` or `*` lists,
 * paragraphs, `**bold**` and `[text](https://...)` links. Everything is
 * escaped first; a link that is not `https` is kept as its text only.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { accountUrl, emailDocument, escapeHtml, httpsUrl, link, oneLine, type RenderedEmail } from '../escape.ts';

export interface BriefingEmailInput {
  /** ISO week, `YYYY-Www`. */
  week: string;
  titleEn: string;
  bodyEn: string;
  siteOrigin: string;
}

/** The Swedish version of an issue in the members' area. */
export function briefingSwedishUrl(siteOrigin: string, week: string): string {
  return `${siteOrigin}/members/briefings/?week=${encodeURIComponent(week)}&lang=sv`;
}

const LINK_PATTERN = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const BOLD_PATTERN = /\*\*(.+?)\*\*/g;

/** Inline Markdown to HTML: escaped text, `**bold**`, and `https` links. */
function inlineHtml(raw: string): string {
  let html = '';
  let last = 0;
  for (const match of raw.matchAll(LINK_PATTERN)) {
    html += escapeHtml(raw.slice(last, match.index)).replace(BOLD_PATTERN, '<strong>$1</strong>');
    const href = httpsUrl(match[2]);
    html += href ? link(href, match[1].replace(BOLD_PATTERN, '$1')) : escapeHtml(match[1]);
    last = match.index + match[0].length;
  }
  return html + escapeHtml(raw.slice(last)).replace(BOLD_PATTERN, '<strong>$1</strong>');
}

/** Inline Markdown to plain text: links become `text (address)`, bold marks go. */
function inlineText(raw: string): string {
  return raw
    .replace(LINK_PATTERN, (_whole, text: string, url: string) => {
      const href = httpsUrl(url);
      return href ? `${text} (${href})` : text;
    })
    .replace(BOLD_PATTERN, '$1');
}

type Block = { kind: 'heading'; level: 2 | 3; text: string } | { kind: 'list'; items: string[] } | { kind: 'paragraph'; text: string };

const HEADING = /^(#{1,3})\s+(.*)$/;
const LIST_ITEM = /^[-*]\s+(.*)$/;

function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of markdown.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((line) => line.trim()).filter((line) => line !== '');
    if (lines.length === 0) continue;
    const heading = lines.length === 1 ? HEADING.exec(lines[0]) : null;
    if (heading) blocks.push({ kind: 'heading', level: heading[1].length === 3 ? 3 : 2, text: heading[2] });
    else if (lines.every((line) => LIST_ITEM.test(line))) blocks.push({ kind: 'list', items: lines.map((line) => LIST_ITEM.exec(line)?.[1] ?? line) });
    else blocks.push({ kind: 'paragraph', text: lines.join(' ') });
  }
  return blocks;
}

/** Renders the Markdown subset to escaped HTML and to plain text. */
export function renderMarkdownSubset(markdown: string): { html: string; text: string } {
  const html: string[] = [];
  const text: string[] = [];
  for (const block of parseBlocks(markdown)) {
    if (block.kind === 'heading') {
      html.push(`<h${block.level}>${inlineHtml(block.text)}</h${block.level}>`);
      text.push(inlineText(block.text).toUpperCase());
    } else if (block.kind === 'list') {
      html.push(`<ul>\n${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join('\n')}\n</ul>`);
      text.push(block.items.map((item) => `- ${inlineText(item)}`).join('\n'));
    } else {
      html.push(`<p>${inlineHtml(block.text)}</p>`);
      text.push(inlineText(block.text));
    }
  }
  return { html: html.join('\n'), text: text.join('\n\n') };
}

const FOOTER_LEAD = 'You get this email because you subscribe to Riksdagsmonitor. Manage your subscription and emails on your ';
const ACCOUNT_PAGE = 'account page';

export function renderBriefing(input: BriefingEmailInput): RenderedEmail {
  const title = oneLine(input.titleEn);
  const subject = oneLine(`Riksdagsmonitor weekly briefing, ${input.week}: ${title}`);
  const swedish = briefingSwedishUrl(input.siteOrigin, input.week);
  const account = accountUrl(input.siteOrigin);
  const body = renderMarkdownSubset(input.bodyEn);

  const html = [
    `<p>${escapeHtml(`Weekly briefing, ${input.week}`)}</p>`,
    `<h1>${escapeHtml(title)}</h1>`,
    `<p lang="sv">${link(swedish, 'Läs på svenska')}</p>`,
    body.html,
  ].join('\n');
  const footerHtml = `<p>${escapeHtml(FOOTER_LEAD)}${link(account, ACCOUNT_PAGE)}.</p>`;

  const text = [`Weekly briefing, ${input.week}`, title, '', `Läs på svenska: ${swedish}`, '', body.text, '', '--', `${FOOTER_LEAD}${ACCOUNT_PAGE}: ${account}`].join('\n');
  return { subject, html: emailDocument('en', subject, html, footerHtml), text };
}
