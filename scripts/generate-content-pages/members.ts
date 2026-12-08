/**
 * @module Infrastructure/GenerateContentPages/Members
 * @description The members' area pages (unit U8, MembersArea): the hub
 * `members/index.html` and `members/{voting-history,forecasts,briefings,
 * saved-searches}/index.html`.
 *
 * Each page is a static shell: a loading line, a notice box and a content
 * area that is `hidden` and holds no members' content, only empty
 * containers. `src/browser/members/*.ts` runs the access check through the
 * API first and fills the content in only when it passes, so asking for a
 * page by its address never returns members' content (AC8.4.1). The pages
 * are personal: `noindex` and out of the sitemap. Texts carry `members.*`
 * `data-i18n` keys in the 14 interface languages.
 *
 * Direction A (US-0405 U7, AC1.9.3, `A-Account-States`): "Checking your
 * subscription…" is a status line before the content; the notice box is
 * the shared info notice (signed out, session ended, subscription ended,
 * each with one action shown as a button) or error notice (unavailable,
 * `role="alert"`); the voting table is a ruled `.rm-table`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { noticeBox, renderBillingPage } from './subscribe.js';
import { SIGN_IN_PAGE_PATH, renderSignInPage } from './sign-in.js';

interface MembersPage {
  /** Where it is written, relative to the site root. */
  readonly path: string;
  /** The container `src/browser/main.ts` loads the page's module into. */
  readonly containerId: string;
  readonly titleKey: string;
  readonly title: string;
  readonly description: string;
  readonly leadKey: string;
  readonly lead: string;
  /** The page's own containers inside the content area. */
  readonly content: string;
}

const HUB_LINKS: ReadonlyArray<readonly [string, string, string]> = [
  ['/members/voting-history/', 'members.hub.links.history', 'Voting histories'],
  ['/members/forecasts/', 'members.hub.links.forecasts', 'Committee forecasts'],
  ['/members/briefings/', 'members.hub.links.briefings', 'Weekly briefings'],
  ['/members/saved-searches/', 'members.hub.links.searches', 'Saved searches'],
];

const HUB_CONTENT = `        <p class="rm-members-help" data-rm-members-new-count role="status" hidden></p>
        <ul class="rm-members-links">
${HUB_LINKS.map(([href, key, text]) => `          <li><a href="${href}" data-testid="members-hub-link" data-i18n="${key}">${text}</a></li>`).join('\n')}
        </ul>`;

const HISTORY_CONTENT = `        <div class="rm-members-field">
          <label id="members-search-label" for="members-search" data-i18n="members.history.searchLabel">Find a member</label>
          <p id="members-search-help" class="rm-members-help" data-i18n="members.history.searchHelp">Type part of a name, then choose a member from the list.</p>
          <div class="rm-members-combobox">
            <input id="members-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="members-options" aria-describedby="members-search-help" autocomplete="off" spellcheck="false" data-rm-members-search>
            <ul id="members-options" class="rm-members-options" role="listbox" aria-labelledby="members-search-label" data-rm-members-options hidden></ul>
          </div>
          <p class="rm-visually-hidden" role="status" aria-live="polite" data-rm-members-match-count></p>
        </div>
        <p class="rm-members-help" role="status" aria-live="polite" data-rm-members-history-status></p>
        <p class="rm-members-seat" data-rm-members-seat hidden></p>
        <div class="rm-table-scroll">
          <table class="rm-table rm-members-table" data-rm-members-votes hidden>
            <caption></caption>
            <thead><tr><th scope="col" data-i18n="members.history.columns.date">Date</th><th scope="col" data-i18n="members.history.columns.matter">Matter</th><th scope="col" data-i18n="members.history.columns.subject">Subject</th><th scope="col" data-i18n="members.history.columns.vote">Vote</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>`;

const FORECASTS_CONTENT = `        <div class="rm-members-committees" data-rm-members-committees></div>`;

const BRIEFINGS_CONTENT = `        <ul class="rm-members-list" data-rm-members-briefings></ul>
        <article class="rm-members-issue" data-rm-members-issue aria-live="polite" hidden></article>`;

const SEARCHES_CONTENT = `        <h2 tabindex="-1" data-rm-members-searches-heading data-i18n="members.searches.listTitle">Your saved searches</h2>
        <p class="rm-members-help" role="status" aria-live="polite" data-rm-members-status></p>
        <ul class="rm-members-list" data-rm-members-searches></ul>`;

/** The five members pages, keyed by name. */
export const MEMBERS_PAGES = {
  hub: {
    path: 'members/index.html',
    containerId: 'members-hub',
    titleKey: 'members.hub.title',
    title: 'Members\' area',
    description: 'The Riksdagsmonitor members\' area: voting histories, committee forecasts, weekly briefings and saved searches.',
    leadKey: 'members.hub.lead',
    lead: 'Everything your subscription adds, in one place.',
    content: HUB_CONTENT,
  },
  votingHistory: {
    path: 'members/voting-history/index.html',
    containerId: 'members-voting-history',
    titleKey: 'members.history.title',
    title: 'Voting histories',
    description: 'Every vote a member of the Riksdag has cast this term.',
    leadKey: 'members.history.lead',
    lead: 'Every vote a member has cast this term, newest first.',
    content: HISTORY_CONTENT,
  },
  forecasts: {
    path: 'members/forecasts/index.html',
    containerId: 'members-forecasts',
    titleKey: 'members.forecasts.title',
    title: 'Committee forecasts',
    description: 'When each Riksdag committee is expected to report on its open matters.',
    leadKey: 'members.forecasts.lead',
    lead: 'When each committee is expected to report on its open matters, from how long it has taken this term.',
    content: FORECASTS_CONTENT,
  },
  briefings: {
    path: 'members/briefings/index.html',
    containerId: 'members-briefings',
    titleKey: 'members.briefings.title',
    title: 'Weekly briefings',
    description: 'Every issue of the Riksdagsmonitor weekly briefing.',
    leadKey: 'members.briefings.lead',
    lead: 'Every issue of the weekly briefing, newest first.',
    content: BRIEFINGS_CONTENT,
  },
  savedSearches: {
    path: 'members/saved-searches/index.html',
    containerId: 'members-saved-searches',
    titleKey: 'members.searches.title',
    title: 'Saved searches',
    description: 'Your saved searches and their email alerts.',
    leadKey: 'members.searches.lead',
    lead: 'We email you when something new matches a saved search.',
    content: SEARCHES_CONTENT,
  },
} as const satisfies Record<string, MembersPage>;

export type MembersPageName = keyof typeof MEMBERS_PAGES;

/** The page content between the frame's header and footer. */
export function renderMembersBody(name: MembersPageName): string {
  const page: MembersPage = MEMBERS_PAGES[name];
  return `    <div class="rm-page rm-members" id="${page.containerId}">
      <h1 data-i18n="${page.titleKey}">${page.title}</h1>
      <p class="rm-lead" data-i18n="${page.leadKey}">${page.lead}</p>
      <p class="rm-members-checking" data-rm-members-loading role="status" data-i18n="members.gate.checking">Checking your subscription…</p>
      ${noticeBox('data-rm-members-notice', { className: 'rm-members-notice' })}
      <div class="rm-members-content" data-rm-members-content hidden>
${page.content}
      </div>
    </div>`;
}

/** One whole members page. */
export function renderMembersPage(name: MembersPageName): string {
  const page: MembersPage = MEMBERS_PAGES[name];
  return renderBillingPage({ title: page.title, description: page.description, canonicalPath: page.path }, renderMembersBody(name), { noindex: true });
}

/** Write the five members pages and the sign-in page under `outDir`; returns the paths written. */
export function generateMembersPages(outDir: string): string[] {
  const pages: Array<readonly [string, string]> = (Object.keys(MEMBERS_PAGES) as MembersPageName[]).map((name) => [MEMBERS_PAGES[name].path, renderMembersPage(name)]);
  pages.push([SIGN_IN_PAGE_PATH, renderSignInPage()]);
  return pages.map(([path, html]) => {
    const file = join(outDir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    return file;
  });
}
