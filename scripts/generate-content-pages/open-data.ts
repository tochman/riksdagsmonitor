/**
 * @module Infrastructure/GenerateContentPages/OpenData
 * @description The open-data file list (ContentPages, U4, US2.4, AC2.4.1):
 * every CSV under `cia-data/`, with a title, its size and a download link.
 * Titles come from `cia-data/data-manifest.json` where it describes the
 * file, and otherwise from the file name. {@link renderOpenDataPage}
 * renders the list as `open-data/index.html`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { escapeHtml } from '../html-utils.js';
import { renderChromedPage } from '../render-lib/chrome.js';

/** One downloadable file. */
export interface OpenDataFile {
  /** Path under the data folder, with `/` separators. */
  readonly path: string;
  readonly title: string;
  readonly sizeBytes: number;
  readonly href: string;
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

/**
 * Every CSV under `dir`, sorted by path. Throws {@link OpenDataError} naming
 * the folder when it does not exist.
 */
export function listOpenDataFiles(dir: string, opts: { readonly hrefBase: string }): OpenDataFile[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    throw new OpenDataError(`The open data folder ${dir} does not exist`);
  }
  const titles = manifestTitles(dir);
  return collectCsv(dir)
    .map((full): OpenDataFile => {
      const path = relative(dir, full).split(sep).join('/');
      const name = path.slice(path.lastIndexOf('/') + 1);
      return {
        path,
        title: titles.get(name) ?? titleFromFileName(name),
        sizeBytes: statSync(full).size,
        href: `${opts.hrefBase}${path}`,
      };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** The Riksdag's own open-data portal. */
export const RIKSDAGEN_OPEN_DATA_URL = 'https://data.riksdagen.se/';

/**
 * The open-data page (`open-data/index.html`), one page in the 14 interface
 * languages: the labels carry `data-i18n` keys, the file titles stay as the
 * data describes them (English).
 */
export function renderOpenDataPage(files: readonly OpenDataFile[]): string {
  const rows = files.map((f) => `          <tr>
            <th scope="row" lang="en">${escapeHtml(f.title)}<br><code class="rm-ltr" dir="ltr">${escapeHtml(f.path)}</code></th>
            <td class="rm-ltr" dir="ltr">${escapeHtml(formatFileSize(f.sizeBytes))}</td>
            <td><a href="${escapeHtml(f.href)}" download data-i18n="openData.download">Download</a></td>
          </tr>`).join('\n');
  const body = `    <div class="rm-page">
      <h1 data-i18n="openData.title">Open data</h1>
      <p class="rm-lead" data-i18n="openData.lead">Every table behind this site, as CSV files you can open in any spreadsheet program.</p>
      <p><span data-i18n="openData.source">The data comes from the Riksdag's open data, collected into tables by the Citizen Intelligence Agency, an open source project.</span> <a href="${RIKSDAGEN_OPEN_DATA_URL}" rel="noopener noreferrer" data-i18n="openData.riksdagen">The Riksdag's own open data</a></p>
      <div class="rm-table-scroll">
        <table class="rm-open-data-table">
          <thead><tr><th scope="col" data-i18n="openData.file">File</th><th scope="col" data-i18n="openData.size">Size</th><th scope="col"><span class="rm-visually-hidden" data-i18n="openData.download">Download</span></th></tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </div>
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
