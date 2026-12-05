/**
 * @module Infrastructure/GenerateHomepage/Sections
 * @description The Direction A homepage `<main>` (HomePage, U4): in order,
 * the headline with the hemicycle and seat list (US2.2), "This week in the
 * chamber" (US2.1), "Check the record" with the search box (US2.4), "How a
 * bill becomes law" with four steps that link to lessons (US2.5), and the
 * subscription band.
 *
 * One `h1`, an `h2` per section and an `h3` per step; no heading names an
 * audience (AC2.3.2). Every label carries its `data-i18n` key; the English
 * text written here is what the browser shows before (or without) the
 * translation. "This week" is written once per article language (English
 * and Swedish); `src/browser/home/` shows the one that matches the
 * interface. No inline styles: the layout is in `styles/foundation/pages.css`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { renderHemicycle, renderSeatSummary, shareNameHtml } from './hemicycle.js';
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

/** The lesson page for a lesson number and slug, with its Swedish twin for the browser to swap in. */
function lessonLink(number: number, slug: string): string {
  return `href="learn/${number}-${slug}-en.html" data-rm-lesson-sv="learn/${number}-${slug}-sv.html"`;
}

const DATE_LOCALES: Readonly<Record<ThisWeekLanguage, string>> = { en: 'en-GB', sv: 'sv-SE' };

function formatDay(date: string, lang: ThisWeekLanguage): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(DATE_LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

function renderHero(input: HomeInput): string {
  const list = input.seats.shares
    .map((share) => `          <li class="rm-seat-item rm-seat-item--${share.kind}" data-seat-party="${escapeHtml(share.code)}">${shareNameHtml(share)} <span class="rm-seat-count">${share.seats}</span></li>`)
    .join('\n');
  return `    <section class="rm-home-hero rm-wrap" aria-labelledby="rm-home-title">
      <div class="rm-home-hero-text">
        <h1 id="rm-home-title" data-i18n="home.hero.title">What Sweden's parliament decided this week</h1>
        <p class="rm-home-lead" data-i18n="home.hero.lead">Plain explanations of the votes, debates and decisions in the Riksdag, with the data behind them.</p>
      </div>
      <figure class="rm-home-chamber">
        ${renderHemicycle(input.seats, { summaryId: 'rm-home-seats-summary' })}
        ${renderSeatSummary(input.seats, { id: 'rm-home-seats-summary' })}
        <figcaption class="rm-seat-list-caption">${t('home.seats.caption', 'Seats by party')} <span class="rm-ltr" dir="ltr">${escapeHtml(input.term)}</span></figcaption>
        <ul class="rm-seat-list" role="list">
${list}
        </ul>
      </figure>
    </section>`;
}

function renderWeekList(week: ThisWeek, lang: ThisWeekLanguage): string {
  const hidden = lang === 'en' ? '' : ' hidden';
  const quiet = week.quietWeek
    ? `\n        <p class="rm-week-quiet" data-i18n="home.thisWeek.quiet">The chamber has no decisions this week. These are the most recent ones.</p>`
    : '';
  const items = week.items.map((item) => `          <li class="rm-week-item">
            <time datetime="${escapeHtml(item.date)}">${escapeHtml(formatDay(item.date, lang))}</time>
            <a class="rm-week-title" href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a>
            <p class="rm-week-summary">${escapeHtml(item.summary)}</p>
          </li>`).join('\n');
  const list = week.items.length > 0
    ? `\n        <ol class="rm-week-list" role="list">\n${items}\n        </ol>`
    : `\n        <p class="rm-week-none" data-i18n="home.thisWeek.none">There are no decision articles yet.</p>`;
  return `      <div class="rm-week" data-rm-this-week="${lang}" lang="${lang}"${hidden}>${quiet}${list}
      </div>`;
}

function renderThisWeek(input: HomeInput): string {
  return `      <section class="rm-home-week" aria-labelledby="rm-home-week-title">
        <h2 id="rm-home-week-title" data-i18n="home.thisWeek.title">This week in the chamber</h2>
${THIS_WEEK_LANGUAGES.map((lang) => renderWeekList(input.thisWeek[lang], lang)).join('\n')}
        <p class="rm-home-more"><a href="news/index.html" data-i18n="home.thisWeek.allNews">All news</a></p>
      </section>`;
}

function renderSearch(): string {
  const link = (href: string, textKey: string, text: string, linkKey: string, linkText: string): string =>
    `          <li>${t(textKey, text)} <a href="${href}" data-i18n="${linkKey}">${escapeHtml(linkText)}</a></li>`;
  return `      <section class="rm-home-search" aria-labelledby="rm-home-search-title">
        <h2 id="rm-home-search-title" data-i18n="home.search.title">Check the record</h2>
        <form class="rm-home-search-form" role="search" action="dashboard/index.html" data-rm-home-search>
          <label for="rm-home-search-input" data-i18n="home.search.label">Search votes, members and documents</label>
          <div class="rm-home-search-row">
            <input type="search" id="rm-home-search-input" name="q" autocomplete="off" required>
            <button type="submit" class="rm-button" data-i18n="home.search.button">Search</button>
          </div>
        </form>
        <div class="rm-home-search-results" data-rm-home-search-results aria-live="polite"></div>
        <div class="rm-home-search-texts" hidden>
          <span data-rm-search-text="noMatch" data-i18n="home.search.noMatch">Nothing matched your search. Try the dashboards or the open data instead.</span>
          <span data-rm-search-text="unavailable" data-i18n="home.search.unavailable">Search is not available right now. Try the dashboards or the open data instead.</span>
          <span data-rm-search-text="member" data-i18n="home.search.kinds.member">Members</span>
          <span data-rm-search-text="vote" data-i18n="home.search.kinds.vote">Votes</span>
          <span data-rm-search-text="document" data-i18n="home.search.kinds.document">Documents</span>
          <span data-rm-search-text="dashboards" data-i18n="home.search.dashboardsLink">Dashboards</span>
          <span data-rm-search-text="open-data" data-i18n="home.search.downloadLink">Open data</span>
        </div>
        <ul class="rm-home-search-links" role="list">
${link('dashboards/parties.html', 'home.search.votes', 'Every vote, by party and member', 'home.search.votesLink', 'Votes')}
${link('dashboard/index.html', 'home.search.dashboards', 'Party and committee dashboards', 'home.search.dashboardsLink', 'Dashboards')}
${link('open-data/index.html', 'home.search.download', 'Download the data as CSV', 'home.search.downloadLink', 'Open data')}
        </ul>
      </section>`;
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
          <h3><a ${lessonLink(...step.lesson)} data-i18n="home.steps.${step.key}.title">${escapeHtml(step.title)}</a></h3>
          <p data-i18n="home.steps.${step.key}.text">${escapeHtml(step.text)}</p>
        </li>`).join('\n');
  return `    <section class="rm-home-steps rm-wrap" aria-labelledby="rm-home-steps-title">
      <h2 id="rm-home-steps-title"><a ${lessonLink(2, 'how-a-bill-becomes-law')} data-i18n="home.steps.title">How a bill becomes law</a></h2>
      <p class="rm-home-lead" data-i18n="home.steps.lead">Four steps every decision passes through. Each links to a short lesson with questions to discuss.</p>
      <ol class="rm-steps" role="list">
${steps}
      </ol>
    </section>`;
}

function renderSubscribe(): string {
  return `    <section class="rm-home-subscribe rm-band rm-band--dark" aria-labelledby="rm-home-subscribe-title">
      <div class="rm-wrap">
        <h2 id="rm-home-subscribe-title" data-i18n="home.subscribe.title">Deeper analysis, every week</h2>
        <p data-i18n="home.subscribe.text">Subscribers get a weekly briefing, member voting histories and committee forecasts. Cancel any time.</p>
        <p class="rm-home-price" data-i18n="home.subscribe.price">€9 a month</p>
        <a class="rm-button rm-button--on-dark" href="subscribe/index.html" data-i18n="home.subscribe.button">Start a subscription</a>
      </div>
    </section>`;
}

/** The homepage `<main>`, from the headline to the subscription band. */
export function renderHomeMain(input: HomeInput): string {
  return `<main id="main-content" class="rm-home" data-rm-home>
${renderHero(input)}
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
