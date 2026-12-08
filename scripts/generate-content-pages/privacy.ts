/**
 * @module Infrastructure/GenerateContentPages/Privacy
 * @description The privacy page (ContentPages, U4, US8.10, AC8.10.1), in
 * English (`privacy.html`) and Swedish (`privacy_sv.html`), linked from
 * every footer. It says what the site keeps about a member (email address,
 * plan, status and saved searches, NFR6), why, for how long, which
 * companies handle it (Supabase, Stripe, Resend), and points to the
 * account page for downloading or deleting it (AC8.10.3, AC8.10.4).
 *
 * The text is an AI draft in plain language; the maintainer approves it
 * (see TRANSLATION_GUIDE.md). Like the political-intelligence and sitemap
 * pages it is a content page in English and Swedish, so its text lives
 * here rather than in the interface locales. It also writes the open-data
 * page; {@link generateContentPages} writes all three, dating the open
 * data files with the build date it is given.
 *
 * Since US-0405 U8 (AC1.10.1) the companies that handle the data are a
 * ruled `.rm-table` with a caption, row headers and `data-label` cells,
 * which stacks on a phone; read row by row it says the same sentences as
 * the list it replaces.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { escapeHtml } from '../html-utils.js';
import { renderChromedPage } from '../render-lib/chrome.js';
import { listOpenDataFiles, renderOpenDataPage } from './open-data.js';

/** The languages the privacy page is written in. */
export type PrivacyLanguage = 'en' | 'sv';

/**
 * A ruled table (`.rm-table`, US1.3). Each row is a row header and one
 * value; read together they make the sentence the page said before as a
 * list item ("Supabase" + "stores your account…"), so the text is unchanged.
 */
interface TableBlock {
  readonly caption: string;
  /** The row-header column and the value column. */
  readonly columns: readonly [string, string];
  readonly rows: ReadonlyArray<readonly [string, string]>;
}

type Block = string | readonly string[] | TableBlock;

interface Section {
  readonly id: string;
  readonly heading: string;
  /** Paragraphs, lists or a table; `{{account}}` becomes the link to the account page. */
  readonly blocks: readonly Block[];
}

interface PrivacyText {
  readonly title: string;
  readonly description: string;
  readonly lead: string;
  readonly toc: string;
  readonly account: string;
  readonly sections: readonly Section[];
}

/** The privacy text. AI draft; approval is the maintainer's. */
export const PRIVACY_TEXT: Readonly<Record<PrivacyLanguage, PrivacyText>> = {
  en: {
    title: 'Privacy',
    description: 'What Riksdagsmonitor keeps about you, why, and for how long.',
    lead: 'This page explains what Riksdagsmonitor keeps about you, why, and for how long. You can read the whole site without an account.',
    toc: 'On this page',
    account: 'Your account',
    sections: [
      {
        id: 'what',
        heading: 'What we keep',
        blocks: [
          'If you create an account, we keep four things:',
          ['your email address', 'your plan: free or subscriber', 'the status of your subscription, for example active or cancelled', 'the saved searches you create'],
          'We do not keep your card details. You pay on the payment provider\'s own page, and only the provider sees your card.',
        ],
      },
      {
        id: 'why',
        heading: 'Why we keep it',
        blocks: [[
          'Your email address lets you sign in, and it is where we send the alerts you ask for.',
          'Your plan and status tell the site which pages you can open.',
          'Your saved searches are listed in your members\' area, and we email you when something new matches one of them.',
        ]],
      },
      {
        id: 'how-long',
        heading: 'How long we keep it',
        blocks: [
          'We keep it for as long as you have an account. When you delete your account, we cancel your subscription and delete what we keep about you.',
          'If you do not use the site for 30 days, you are signed out, but your account stays until you delete it.',
          'The payment provider keeps its own records of your payments, as the law requires.',
        ],
      },
      {
        id: 'who',
        heading: 'Who handles it for us',
        blocks: [
          'Three companies handle this data for us, and only for the jobs below:',
          {
            caption: 'Companies that handle your data',
            columns: ['Company', 'What it does'],
            rows: [
              ['Supabase', 'stores your account and your saved searches.'],
              ['Stripe', 'takes your payments and holds your card details.'],
              ['Resend', 'sends our emails to you.'],
            ],
          },
        ],
      },
      {
        id: 'your-choices',
        heading: 'What you can do',
        blocks: [
          'On {{account}} you can download a file with everything we keep about you, or delete your account.',
        ],
      },
    ],
  },
  sv: {
    title: 'Integritet',
    description: 'Vad Riksdagsmonitor sparar om dig, varför och hur länge.',
    lead: 'Här förklarar vi vad Riksdagsmonitor sparar om dig, varför och hur länge. Du kan läsa hela sajten utan konto.',
    toc: 'På den här sidan',
    account: 'Ditt konto',
    sections: [
      {
        id: 'what',
        heading: 'Vad vi sparar',
        blocks: [
          'Om du skapar ett konto sparar vi fyra saker:',
          ['din e-postadress', 'din plan: gratis eller prenumerant', 'statusen för din prenumeration, till exempel aktiv eller avslutad', 'de sökningar du sparar'],
          'Vi sparar inte dina kortuppgifter. Du betalar på betaltjänstens egen sida, och bara betaltjänsten ser ditt kort.',
        ],
      },
      {
        id: 'why',
        heading: 'Varför vi sparar det',
        blocks: [[
          'Med din e-postadress loggar du in, och dit skickar vi de bevakningar du ber om.',
          'Din plan och status talar om för sajten vilka sidor du kan öppna.',
          'Dina sparade sökningar visas på medlemssidorna, och vi mejlar dig när något nytt matchar någon av dem.',
        ]],
      },
      {
        id: 'how-long',
        heading: 'Hur länge vi sparar det',
        blocks: [
          'Vi sparar det så länge du har ett konto. När du raderar ditt konto avslutar vi prenumerationen och raderar det vi sparar om dig.',
          'Om du inte använder sajten på 30 dagar loggas du ut, men kontot finns kvar tills du raderar det.',
          'Betaltjänsten sparar sina egna uppgifter om dina betalningar, så som lagen kräver.',
        ],
      },
      {
        id: 'who',
        heading: 'Vilka som hanterar det åt oss',
        blocks: [
          'Tre företag hanterar uppgifterna åt oss, och bara för det som står här:',
          {
            caption: 'Företag som hanterar dina uppgifter',
            columns: ['Företag', 'Vad det gör'],
            rows: [
              ['Supabase', 'sparar ditt konto och dina sparade sökningar.'],
              ['Stripe', 'tar emot dina betalningar och har dina kortuppgifter.'],
              ['Resend', 'skickar våra mejl till dig.'],
            ],
          },
        ],
      },
      {
        id: 'your-choices',
        heading: 'Vad du kan göra',
        blocks: [
          'På sidan {{account}} kan du ladda ner en fil med allt vi sparar om dig, eller radera ditt konto.',
        ],
      },
    ],
  },
};

/** The account page (U8), relative to the privacy page at the site root. */
export const ACCOUNT_PATH = 'account/index.html';

function fileFor(lang: PrivacyLanguage): string {
  return lang === 'sv' ? 'privacy_sv.html' : 'privacy.html';
}

function isTable(block: Block): block is TableBlock {
  return typeof block === 'object' && 'rows' in block;
}

function renderTable(table: TableBlock): string {
  const [rowHeader, valueHeader] = table.columns.map(escapeHtml);
  const rows = table.rows.map(([name, value]) => `            <tr>
              <th scope="row">${escapeHtml(name)}</th>
              <td data-label="${valueHeader}">${escapeHtml(value)}</td>
            </tr>`).join('\n');
  return `        <table class="rm-table">
          <caption>${escapeHtml(table.caption)}</caption>
          <thead><tr><th scope="col">${rowHeader}</th><th scope="col">${valueHeader}</th></tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>`;
}

function renderBlock(block: Block, accountLink: string): string {
  const fill = (s: string): string => escapeHtml(s).replace('{{account}}', accountLink);
  if (typeof block === 'string') return `        <p>${fill(block)}</p>`;
  if (isTable(block)) return renderTable(block);
  return `        <ul>\n${block.map((item) => `          <li>${fill(item)}</li>`).join('\n')}\n        </ul>`;
}

/** The privacy page in one language. */
export function renderPrivacyPage(lang: PrivacyLanguage): string {
  const text = PRIVACY_TEXT[lang];
  const accountLink = `<a href="${ACCOUNT_PATH}">${escapeHtml(text.account)}</a>`;
  const toc = text.sections.map((s) => `          <li><a href="#${s.id}">${escapeHtml(s.heading)}</a></li>`).join('\n');
  const sections = text.sections.map((s) => `      <section id="${s.id}" aria-labelledby="${s.id}-title">
        <h2 id="${s.id}-title">${escapeHtml(s.heading)}</h2>
${s.blocks.map((b) => renderBlock(b, accountLink)).join('\n')}
      </section>`).join('\n');
  const body = `    <div class="rm-page rm-page--long-text">
      <h1>${escapeHtml(text.title)}</h1>
      <p class="rm-lead">${escapeHtml(text.lead)}</p>
      <nav class="rm-toc" aria-labelledby="rm-toc-title">
        <h2 id="rm-toc-title">${escapeHtml(text.toc)}</h2>
        <ul>
${toc}
        </ul>
      </nav>
${sections}
    </div>`;
  return renderChromedPage({
    lang,
    title: text.title,
    description: text.description,
    canonicalPath: fileFor(lang),
    hreflangAlternates: { en: fileFor('en'), sv: fileFor('sv') },
    defaultAlternateBase: fileFor('en'),
    ogType: 'website',
    heroBanner: false,
    currentSection: null,
  }, body);
}

/** Where the content-page generator reads and writes. */
export interface GenerateContentPagesOptions {
  /** The site root the pages are written into. */
  readonly outDir: string;
  /** The CIA data folder listed on the open-data page. */
  readonly dataDir: string;
  /** The build date, `YYYY-MM-DD`, shown as each file's "Last updated". */
  readonly buildDate: string;
}

/** Write `privacy.html`, `privacy_sv.html` and `open-data/index.html`; returns the paths written. */
export function generateContentPages(opts: GenerateContentPagesOptions): string[] {
  const written: string[] = [];
  for (const lang of ['en', 'sv'] as const) {
    const file = join(opts.outDir, fileFor(lang));
    writeFileSync(file, renderPrivacyPage(lang));
    written.push(file);
  }
  const openDataDir = join(opts.outDir, 'open-data');
  mkdirSync(openDataDir, { recursive: true });
  const openDataFile = join(openDataDir, 'index.html');
  writeFileSync(openDataFile, renderOpenDataPage(listOpenDataFiles(opts.dataDir, { hrefBase: '../cia-data/', buildDate: opts.buildDate })));
  written.push(openDataFile);
  return written;
}
