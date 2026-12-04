/**
 * @module tests/backfill-article-metadata/rules/canonical
 * @description NEW per Hack23/riksdagsmonitor#2624 — contract tests for
 * the canonical SEO surface that the backfill orchestrator relies on:
 * the `<meta property="og:locale">` single-tag regex (the anchor where
 * the alternates are inserted), the BCP-47 `nb`/`no` Norwegian
 * preference, and the canonical `og:locale` alias table (e.g. `no_NO`
 * → `nb_NO`).
 *
 * These are split from `tests/backfill-article-metadata.test.ts`
 * (725 lines) per the issue spec which calls for a `rules/canonical`
 * file. They guard the regex contract the backfill script keys off —
 * any regression here would silently skip every hand-authored breaking-
 * news / realtime-pulse / evening-analysis file.
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { OG_LOCALE } from '../../../scripts/backfill-news-og-locale-alternate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const BACKFILL_SCRIPT_PATH = path.join(REPO_ROOT, 'scripts', 'backfill-news-og-locale-alternate.ts');
const BACKFILL_SOURCE = fs.readFileSync(BACKFILL_SCRIPT_PATH, 'utf-8');

describe('canonical og:locale regex — anchor contract', () => {
  it('the script defines a regex matching the single `<meta property="og:locale">` tag', () => {
    // The script must contain a regex that targets the OG locale anchor —
    // this is where the 13 sibling og:locale:alternate tags are inserted.
    expect(BACKFILL_SOURCE).toMatch(/og:locale["'][^]*?content/);
  });

  it('the script enumerates the 2 canonical locale codes of the build languages (en_US, sv_SE)', () => {
    // Articles are built in English and Swedish only; the single-source
    // list is scripts/generate-news-indexes/constants/languages.ts.
    expect(OG_LOCALE).toEqual({ en: 'en_US', sv: 'sv_SE' });
    expect(BACKFILL_SOURCE).toMatch(/en_US/);
    expect(BACKFILL_SOURCE).toMatch(/sv_SE/);
  });
});

describe('canonical og:locale alias rule — BCP-47 nb over legacy no', () => {
  it('the alias table maps the legacy `no_NO` locale to canonical `nb_NO`', () => {
    expect(BACKFILL_SOURCE).toMatch(/no_NO[^]{0,40}nb_NO/);
  });

  it('the script documents the BCP-47 preference (Norwegian Bokmål)', () => {
    expect(BACKFILL_SOURCE).toMatch(/BCP-47|Bokm[åa]l/);
  });
});

describe('canonical og:locale idempotency rule', () => {
  it('the script documents the "leave file alone if og:locale:alternate exists" rule', () => {
    expect(BACKFILL_SOURCE.toLowerCase()).toMatch(/already contains|idempot|skip|unchanged|untouched/);
  });
});
