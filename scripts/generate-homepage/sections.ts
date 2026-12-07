/**
 * @module Infrastructure/GenerateHomepage/Sections
 * @description The Direction A homepage `<main>` (HomePage, U4; restyled in
 * U3 of the US-0405 design overhaul to its board `A-Home-Dark`): in order,
 * a plain top section with only the headline and one sentence (AC1.6.1, no
 * banner or gradient), the hemicycle beside the seat list (AC1.6.2),
 * "This week in the chamber" with "Check the record" on one tinted band,
 * "How a bill becomes law" with four steps on the one card grid, and the
 * subscription band.
 *
 * Every section sits on the one page width (`rm-wrap`); full-bleed bands
 * wrap it instead of setting a width of their own (FR1.2). One `h1`, an
 * `h2` per section and an `h3` per step; no heading names an audience.
 * Every label carries its `data-i18n` key; the English text written here is
 * what the browser shows before (or without) the translation. Every link,
 * button and field has a stable `data-testid`, and every hook the browser
 * code needs (`tests/public-pages/homepage-hooks.json`, FR5.1) is kept.
 * "This week" is written once per article language (English and Swedish);
 * `src/browser/home/` shows the one that matches the interface. No inline
 * styles: the layout is in `styles/foundation/pages.css`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { renderHemicycle, renderSeatKey, renderSeatSummary } from './hemicycle.js';
import type { SeatSplit } from './seats.js';
import { THIS_WEEK_LANGUAGES, type ThisWeek, type ThisWeekLanguage } from './this-week.js';

/** What the homepage shows. */
export interface HomeInput {
  readonly seats: SeatSplit;
  /** The term the seats belong to, e.g. `2022–2026`. */
  readonly term: string;
  readonly thisWeek: Readonly<Record<ThisWeekLanguage, ThisWeek>>;
}

/** A label with its translation key. */
function t(key: string, text: string): string {
  return `<span data-i18n="${key}">${escapeHtml(text)}</span>`;
}

/** A link whose text is one translated label. */
interface LinkOptions {
  readonly href: string;
  readonly key: string;
  readonly text: string;
  readonly testid: string;
  readonly cls?: string;
  /** The Swedish twin of a lesson link, which `src/browser/home/this-week.ts` swaps in. */
  readonly lessonSv?: string;
}

function link(opts: LinkOptions): string {
  const cls = opts.cls ? ` class="${opts.cls}"` : '';
  const sv = opts.lessonSv ? ` data-rm-lesson-sv="${escapeHtml(opts.lessonSv)}"` : '';
  return `<a${cls} href="${escapeHtml(opts.href)}"${sv} data-i18n="${opts.key}" data-testid="${opts.testid}">${escapeHtml(opts.text)}</a>`;
}

/** The English lesson page for a lesson number and slug, with its Swedish twin. */
function lesson(number: number, slug: string): Pick<LinkOptions, 'href' | 'lessonSv'> {
  return { href: `learn/${number}-${slug}-en.html`, lessonSv: `learn/${number}-${slug}-sv.html` };
}

/**
 * A section labelled by its heading. `onPageWidth` puts the section itself
 * on the page width; a section inside a band (which holds the page width
 * for it) leaves it off, so the width is never set twice.
 */
function section(opts: { readonly cls: string; readonly labelledBy: string; readonly onPageWidth: boolean }, body: string): string {
  const cls = opts.onPageWidth ? `${opts.cls} rm-wrap` : opts.cls;
  const indent = opts.onPageWidth ? '    ' : '      ';
  return `${indent}<section class="${cls}" aria-labelledby="${opts.labelledBy}">
${body}
${indent}</section>`;
}

/** A section heading with its translation key. */
function heading2(id: string, key: string, text: string): string {
  return `<h2 id="${id}" data-i18n="${key}">${escapeHtml(text)}</h2>`;
}

const DATE_LOCALES: Readonly<Record<ThisWeekLanguage, string>> = { en: 'en-GB', sv: 'sv-SE' };

function formatDay(date: string, lang: ThisWeekLanguage): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(DATE_LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** The top section: the headline and one sentence, nothing else (AC1.6.1). */
function renderHero(): string {
  return section({ cls: 'rm-home-hero', labelledBy: 'rm-home-title', onPageWidth: true }, `      <h1 id="rm-home-title" data-i18n="home.hero.title">What Sweden's parliament decided this week</h1>
      <p class="rm-home-lead" data-i18n="home.hero.lead">Plain explanations of the votes, debates and decisions in the Riksdag, with the data behind them.</p>`);
}

/** The hemicycle beside the seat list, which stacks below it on phone (AC1.6.2). */
function renderSeats(input: HomeInput): string {
  return section({ cls: 'rm-home-seats', labelledBy: 'rm-home-seats-title', onPageWidth: true }, `      <div class="rm-home-chamber">
        ${renderHemicycle(input.seats, { summaryId: 'rm-home-seats-summary' })}
        ${renderSeatSummary(input.seats, { id: 'rm-home-seats-summary' })}
      </div>
      <div class="rm-home-seat-key">
${renderSeatKey(input.seats, { term: input.term, headingId: 'rm-home-seats-title' })}
      </div>`);
}

function renderWeekList(week: ThisWeek, lang: ThisWeekLanguage): string {
  const hidden = lang === 'en' ? '' : ' hidden';
  const quiet = week.quietWeek
    ? `\n          <p class="rm-week-quiet" data-i18n="home.thisWeek.quiet">The chamber has no decisions this week. These are the most recent ones.</p>`
    : '';
  const items = week.items.map((item) => `            <li class="rm-week-item">
              <time datetime="${escapeHtml(item.date)}">${escapeHtml(formatDay(item.date, lang))}</time>
              <a class="rm-week-title" href="${escapeHtml(item.href)}" data-testid="home-week-item-link">${escapeHtml(item.title)}</a>
              <p class="rm-week-summary">${escapeHtml(item.summary)}</p>
            </li>`).join('\n');
  const list = week.items.length > 0
    ? `\n          <ol class="rm-week-list" role="list">\n${items}\n          </ol>`
    : `\n          <p class="rm-week-none" data-i18n="home.thisWeek.none">There are no decision articles yet.</p>`;
  return `        <div class="rm-week" data-rm-this-week="${lang}" lang="${lang}" data-testid="home-week-list-${lang}"${hidden}>${quiet}${list}
        </div>`;
}

function renderThisWeek(input: HomeInput): string {
  return section({ cls: 'rm-home-week', labelledBy: 'rm-home-week-title', onPageWidth: false }, `        ${heading2('rm-home-week-title', 'home.thisWeek.title', 'This week in the chamber')}
${THIS_WEEK_LANGUAGES.map((lang) => renderWeekList(input.thisWeek[lang], lang)).join('\n')}
        <p class="rm-home-more">${link({ href: 'news/index.html', key: 'home.thisWeek.allNews', text: 'All news', testid: 'home-week-all-news-link' })}</p>`);
}

/** The hidden texts `src/browser/home/search.ts` reads for its results. */
const SEARCH_TEXTS: ReadonlyArray<readonly [string, string, string]> = [
  ['noMatch', 'home.search.noMatch', 'Nothing matched your search. Try the dashboards or the open data instead.'],
  ['unavailable', 'home.search.unavailable', 'Search is not available right now. Try the dashboards or the open data instead.'],
  ['member', 'home.search.kinds.member', 'Members'],
  ['vote', 'home.search.kinds.vote', 'Votes'],
  ['document', 'home.search.kinds.document', 'Documents'],
  ['dashboards', 'home.search.dashboardsLink', 'Dashboards'],
  ['open-data', 'home.search.downloadLink', 'Open data'],
];

/** The ruled links under the search box: what the link leads to, then the place. */
const SEARCH_LINKS: ReadonlyArray<{ readonly href: string; readonly id: string; readonly key: string; readonly text: string; readonly placeKey: string; readonly place: string }> = [
  { href: 'dashboards/parties.html', id: 'votes', key: 'home.search.votes', text: 'Every vote, by party and member', placeKey: 'home.search.votesLink', place: 'Votes' },
  { href: 'dashboard/index.html', id: 'dashboards', key: 'home.search.dashboards', text: 'Party and committee dashboards', placeKey: 'home.search.dashboardsLink', place: 'Dashboards' },
  { href: 'open-data/index.html', id: 'open-data', key: 'home.search.download', text: 'Download the data as CSV', placeKey: 'home.search.downloadLink', place: 'Open data' },
];

function renderSearch(): string {
  const texts = SEARCH_TEXTS.map(([name, key, text]) => `          <span data-rm-search-text="${name}" data-i18n="${key}">${escapeHtml(text)}</span>`).join('\n');
  const links = SEARCH_LINKS.map((l) => `          <li><a href="${l.href}" data-testid="home-search-link-${l.id}">${t(l.key, l.text)} <span class="rm-home-search-place" data-i18n="${l.placeKey}">${escapeHtml(l.place)}</span></a></li>`).join('\n');
  return section({ cls: 'rm-home-search', labelledBy: 'rm-home-search-title', onPageWidth: false }, `        ${heading2('rm-home-search-title', 'home.search.title', 'Check the record')}
        <form class="rm-home-search-form" role="search" action="dashboard/index.html" data-rm-home-search>
          <label for="rm-home-search-input" data-i18n="home.search.label">Search votes, members and documents</label>
          <div class="rm-home-search-row">
            <input type="search" id="rm-home-search-input" name="q" autocomplete="off" required data-testid="home-search-input">
            <button type="submit" class="rm-button" data-i18n="home.search.button" data-testid="home-search-submit-button">Search</button>
          </div>
        </form>
        <div class="rm-home-search-results" data-rm-home-search-results aria-live="polite"></div>
        <div class="rm-home-search-texts" hidden>
${texts}
        </div>
        <ul class="rm-home-search-links" role="list">
${links}
        </ul>`);
}

/** The four steps, each with the lesson it links to. */
const STEPS: ReadonlyArray<{ readonly key: string; readonly title: string; readonly text: string; readonly lesson: readonly [number, string] }> = [
  { key: 'bill', title: 'A bill or motion', text: 'The government proposes a bill, and members answer with motions.', lesson: [2, 'how-a-bill-becomes-law'] },
  { key: 'committee', title: 'Committee', text: 'One of 15 committees studies it and writes a report.', lesson: [3, 'what-a-committee-does'] },
  { key: 'debate', title: 'Debate', text: 'Members debate the report in the chamber.', lesson: [2, 'how-a-bill-becomes-law'] },
  { key: 'vote', title: 'Vote', text: 'All 349 members can vote, and the majority decides.', lesson: [1, 'who-the-349-members-are'] },
];

function renderSteps(): string {
  const steps = STEPS.map((step, i) => `        <li class="rm-step">
          <span class="rm-step-number" aria-hidden="true">${i + 1}</span>
          <h3>${link({ ...lesson(...step.lesson), key: `home.steps.${step.key}.title`, text: step.title, testid: `home-step-${step.key}-link` })}</h3>
          <p data-i18n="home.steps.${step.key}.text">${escapeHtml(step.text)}</p>
        </li>`).join('\n');
  return section({ cls: 'rm-home-steps', labelledBy: 'rm-home-steps-title', onPageWidth: true }, `      <h2 id="rm-home-steps-title">${link({ ...lesson(2, 'how-a-bill-becomes-law'), key: 'home.steps.title', text: 'How a bill becomes law', testid: 'home-steps-title-link' })}</h2>
      <p class="rm-home-lead" data-i18n="home.steps.lead">Four steps every decision passes through. Each links to a short lesson with questions to discuss.</p>
      <ol class="rm-home-step-list rm-card-grid" role="list">
${steps}
      </ol>`);
}

function renderSubscribe(): string {
  return `    <section class="rm-home-subscribe" aria-labelledby="rm-home-subscribe-title">
      <div class="rm-home-subscribe-inner rm-wrap">
        <div class="rm-home-subscribe-text">
          ${heading2('rm-home-subscribe-title', 'home.subscribe.title', 'Deeper analysis, every week')}
          <p data-i18n="home.subscribe.text">Subscribers get a weekly briefing, member voting histories and committee forecasts. Cancel any time.</p>
          <p class="rm-home-price" data-i18n="home.subscribe.price">€9 a month</p>
        </div>
        ${link({ href: 'subscribe/index.html', key: 'home.subscribe.button', text: 'Start a subscription', testid: 'home-subscribe-button', cls: 'rm-button' })}
      </div>
    </section>`;
}

/** The homepage `<main>`, from the headline to the subscription band. */
export function renderHomeMain(input: HomeInput): string {
  return `<main id="main-content" class="rm-home" data-rm-home>
${renderHero()}
${renderSeats(input)}
    <div class="rm-band rm-band--tinted">
      <div class="rm-home-band rm-wrap">
${renderThisWeek(input)}
${renderSearch()}
      </div>
    </div>
${renderSteps()}
${renderSubscribe()}
</main>`;
}
