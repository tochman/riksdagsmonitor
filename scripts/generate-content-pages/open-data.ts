/**
 * @module Infrastructure/GenerateContentPages/OpenData
 * @description The open-data file list (ContentPages, U4, US2.4, AC2.4.1):
 * every CSV under `cia-data/`, with a title, its size and a download link.
 * Titles come from `cia-data/data-manifest.json` where it describes the
 * file, and otherwise from the file name. {@link renderOpenDataPage}
 * renders the list as `open-data/index.html`.
 *
 * Since US-0405 U8 (US1.10 AC1.10.1, ADR-005, board `A-OpenData`) each
 * entry ({@link OpenDataEntry}) also carries its format, the build date
 * (passed in by the caller, so the same input gives the same page), the
 * Riksdag's open data terms as licence and the CIA project as source. The
 * page is a ruled `.rm-table` whose cells carry `data-label`, so the rows
 * stack on a phone; every CSV is listed, the subscriber dashboards' files
 * included. A folder with no CSV throws rather than writing an empty table.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { escapeHtml } from '../html-utils.js';
import { renderChromedPage } from '../render-lib/chrome.js';

/** The Riksdag's open data terms, the licence every file is under (`A-OpenData`, Refined Mockups Q2). */
export const RIKSDAGEN_OPEN_DATA_TERMS_URL = 'https://www.riksdagen.se/sv/dokument-och-lagar/riksdagens-oppna-data/';

/** The project that collects the Riksdag's data into these tables (ADR-005). */
export const CIA_SOURCE_CREDIT: Readonly<{ name: string; url: string }> = Object.freeze({
  name: 'Citizen Intelligence Agency',
  url: 'https://github.com/Hack23/cia',
});

/** One downloadable file (the `OpenDataEntry` of the domain design). */
export interface OpenDataEntry {
  /** Path under the data folder, with `/` separators. */
  readonly path: string;
  readonly title: string;
  /** The file format, from its extension: always `CSV` today. */
  readonly format: string;
  readonly sizeBytes: number;
  readonly href: string;
  /** The day the site was built (`YYYY-MM-DD`), shown as "Last updated". */
  readonly builtAt: string;
  readonly licenceUrl: string;
  readonly sourceCredit: Readonly<{ name: string; url: string }>;
}

/** Options for {@link listOpenDataFiles}. */
export interface ListOpenDataOptions {
  /** Prefix of each download link, e.g. `../cia-data/`. */
  readonly hrefBase: string;
  /** The build date, `YYYY-MM-DD`; the CLI passes the day of the build. */
  readonly buildDate: string;
}

/** The data folder cannot be listed. */
export class OpenDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpenDataError';
  }
}

function collectCsv(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return collectCsv(full);
    return entry.isFile() && entry.name.endsWith('.csv') ? [full] : [];
  });
}

/** File descriptions from the data manifest, by file name. A missing or broken manifest gives none. */
function manifestTitles(dir: string): Map<string, string> {
  const titles = new Map<string, string>();
  const file = join(dir, 'data-manifest.json');
  if (!existsSync(file)) return titles;
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error: unknown) {
    console.warn(`open-data: ignoring ${file}: ${(error as Error).message}`);
    return titles;
  }
  const categories = (manifest as { dataCategories?: Record<string, { files?: unknown }> }).dataCategories ?? {};
  for (const category of Object.values(categories)) {
    if (!Array.isArray(category.files)) continue;
    for (const entry of category.files as Array<{ name?: unknown; description?: unknown }>) {
      if (typeof entry.name === 'string' && typeof entry.description === 'string') titles.set(entry.name, entry.description);
    }
  }
  return titles;
}

/** A readable title from a file name: `view_riksdagen_party_summary_sample.csv` gives "Party summary sample". */
export function titleFromFileName(name: string): string {
  const words = name.replace(/\.csv$/, '').replace(/^view_riksdagen_|^view_/, '').replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A size such as `18 B`, `15 kB` or `1.5 MB`. */
export function formatFileSize(bytes: number): string {
  const trim = (value: number): string => String(Math.round(value * 10) / 10);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${trim(bytes / 1024)} kB`;
  return `${trim(bytes / (1024 * 1024))} MB`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Every CSV under `dir`, sorted by path, each dated `opts.buildDate`.
 * Throws {@link OpenDataError} naming the folder when it does not exist or
 * holds no CSV, and when the build date is not `YYYY-MM-DD`.
 */
export function listOpenDataFiles(dir: string, opts: ListOpenDataOptions): OpenDataEntry[] {
  if (!ISO_DATE.test(opts.buildDate) || Number.isNaN(Date.parse(opts.buildDate))) {
    throw new OpenDataError(`The build date "${opts.buildDate}" is not a YYYY-MM-DD date`);
  }
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    throw new OpenDataError(`The open data folder ${dir} does not exist`);
  }
  const csvFiles = collectCsv(dir);
  if (csvFiles.length === 0) throw new OpenDataError(`The open data folder ${dir} has no CSV files`);
  const titles = manifestTitles(dir);
  return csvFiles
    .map((full): OpenDataEntry => {
      const path = relative(dir, full).split(sep).join('/');
      const name = path.slice(path.lastIndexOf('/') + 1);
      return {
        path,
        title: titles.get(name) ?? titleFromFileName(name),
        format: 'CSV',
        sizeBytes: statSync(full).size,
        href: `${opts.hrefBase}${path}`,
        builtAt: opts.buildDate,
        licenceUrl: RIKSDAGEN_OPEN_DATA_TERMS_URL,
        sourceCredit: CIA_SOURCE_CREDIT,
      };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** The Riksdag's own open-data portal. */
export const RIKSDAGEN_OPEN_DATA_URL = 'https://data.riksdagen.se/';

/** One column of the downloads table: its `openData.*` key and English text. */
interface OpenDataColumn {
  readonly key: string;
  readonly english: string;
}

/** The value columns after the row header, in order (`A-OpenData`). */
const VALUE_COLUMNS = {
  format: { key: 'openData.format', english: 'Format' },
  size: { key: 'openData.size', english: 'Size' },
  lastUpdated: { key: 'openData.lastUpdated', english: 'Last updated' },
  download: { key: 'openData.download', english: 'Download' },
} as const satisfies Record<string, OpenDataColumn>;

/** A value cell; `data-label` repeats its column header for the stacked phone rows. */
function cell(column: OpenDataColumn, content: string, attrs = ''): string {
  return `<td data-label="${column.english}" data-i18n-attr="data-label:${column.key}"${attrs}>${content}</td>`;
}

function renderRow(f: OpenDataEntry): string {
  const title = escapeHtml(f.title);
  const download = `<a href="${escapeHtml(f.href)}" download data-testid="open-data-download"><span data-i18n="openData.download">Download</span><span class="rm-visually-hidden" lang="en"> ${title}</span></a>`;
  return `            <tr>
              <th scope="row"><span class="rm-open-data-name" lang="en">${title}</span> <code class="rm-ltr" dir="ltr">${escapeHtml(f.path)}</code></th>
              ${cell(VALUE_COLUMNS.format, escapeHtml(f.format))}
              ${cell(VALUE_COLUMNS.size, `<span class="rm-ltr" dir="ltr">${escapeHtml(formatFileSize(f.sizeBytes))}</span>`)}
              ${cell(VALUE_COLUMNS.lastUpdated, `<time class="rm-ltr" dir="ltr" datetime="${escapeHtml(f.builtAt)}">${escapeHtml(f.builtAt)}</time>`)}
              ${cell(VALUE_COLUMNS.download, download)}
            </tr>`;
}

function columnHeader(column: OpenDataColumn, hidden = false): string {
  const label = `<span${hidden ? ' class="rm-visually-hidden"' : ''} data-i18n="${column.key}">${column.english}</span>`;
  return `<th scope="col">${label}</th>`;
}

/** The licence, from the first entry: every file is under the same terms. */
function licenceAndCredit(files: readonly OpenDataEntry[]): string {
  const licenceUrl = files[0]?.licenceUrl ?? RIKSDAGEN_OPEN_DATA_TERMS_URL;
  const credit = files[0]?.sourceCredit ?? CIA_SOURCE_CREDIT;
  return `        <p><span data-i18n="openData.licence">Every file is published under the Riksdag's open data terms.</span> <a href="${escapeHtml(licenceUrl)}" rel="noopener noreferrer" data-testid="open-data-licence-link" data-i18n="openData.licenceLink">Riksdag open data terms</a></p>
        <p><span data-i18n="openData.credit">Source:</span> <a href="${escapeHtml(credit.url)}" rel="noopener noreferrer" lang="en" data-testid="open-data-source-credit">${escapeHtml(credit.name)}</a></p>`;
}

/**
 * The open-data page (`open-data/index.html`), one page in the 14 interface
 * languages, as drawn in `A-OpenData` (US-0405 U8, AC1.10.1, ADR-005): the
 * lead, a contents list, where the data comes from with the licence and
 * the CIA credit, the ruled downloads table, and how to use the data. The
 * labels carry `data-i18n` keys; the file titles stay as the data
 * describes them (English).
 */
export function renderOpenDataPage(files: readonly OpenDataEntry[]): string {
  const body = `    <div class="rm-page rm-open-data">
      <h1 data-i18n="openData.title">Open data</h1>
      <p class="rm-lead" data-i18n="openData.lead">Every table behind this site, as CSV files you can open in any spreadsheet program.</p>
      <nav class="rm-toc" aria-labelledby="rm-toc-title">
        <h2 id="rm-toc-title" data-i18n="openData.toc">On this page</h2>
        <ul>
          <li><a href="#source" data-i18n="openData.sourceTitle">Where the data comes from</a></li>
          <li><a href="#files" data-i18n="openData.filesTitle">The files</a></li>
          <li><a href="#use" data-i18n="openData.useTitle">Using the data</a></li>
        </ul>
      </nav>
      <section id="source" aria-labelledby="source-title">
        <h2 id="source-title" data-i18n="openData.sourceTitle">Where the data comes from</h2>
        <p><span data-i18n="openData.source">The data comes from the Riksdag's open data, collected into tables by the Citizen Intelligence Agency, an open source project.</span> <a href="${RIKSDAGEN_OPEN_DATA_URL}" rel="noopener noreferrer" data-i18n="openData.riksdagen">The Riksdag's own open data</a></p>
${licenceAndCredit(files)}
      </section>
      <section id="files" aria-labelledby="files-title">
        <h2 id="files-title" data-i18n="openData.filesTitle">The files</h2>
        <table class="rm-table">
          <caption data-i18n="openData.caption">Every CSV file behind this site, with the day this site was last built.</caption>
          <thead><tr>${columnHeader({ key: 'openData.dataset', english: 'Dataset' })}${Object.values(VALUE_COLUMNS).map((c) => columnHeader(c, c === VALUE_COLUMNS.download)).join('')}</tr></thead>
          <tbody>
${files.map(renderRow).join('\n')}
          </tbody>
        </table>
      </section>
      <section id="use" aria-labelledby="use-title">
        <h2 id="use-title" data-i18n="openData.useTitle">Using the data</h2>
        <p data-i18n="openData.use">Each dashboard also has a Download CSV link for the exact table it shows. If you publish something built on these files, please name the Riksdag and the Citizen Intelligence Agency as the source.</p>
      </section>
    </div>`;
  return renderChromedPage({
    lang: 'en',
    title: 'Open data',
    description: 'Every table behind Riksdagsmonitor, as CSV files you can open in any spreadsheet program.',
    canonicalPath: 'open-data/index.html',
    ogType: 'website',
    heroBanner: false,
    currentSection: null,
  }, body);
}
