#!/usr/bin/env -S npx tsx
/**
 * @module Infrastructure/ArticleRenderer
 * @name Markdown → HTML article renderer (CLI)
 *
 * Usage:
 *   npx tsx scripts/render-articles.ts --date 2026-04-23 --subfolder propositions --lang en
 *   npx tsx scripts/render-articles.ts --all --lang en,sv
 *   npx tsx scripts/render-articles.ts --all --core                 # en + sv
 *
 * Consumes aggregated `news/$YYYY/$MM/$DD/$SUB/article.md` files
 * produced by `aggregate-analysis.ts` and emits one HTML file per
 * requested language:
 *
 *   news/$YYYY/$MM/$DD/$SUB-en.html
 *   news/$YYYY/$MM/$DD/$SUB-sv.html
 *
 * Mermaid diagrams in the markdown survive as `<pre class="mermaid">`
 * blocks and are rendered on the client by `js/lib/mermaid-init.mjs`.
 *
 * The pages themselves are made by `render-lib/article-pages.ts`, which the
 * newsroom's publish job calls too. From 2026-12-15 the Swedish page comes
 * from `article.sv.md`, the newsroom's translation of the whole article.
 * Older articles combine the English `article.md` with the localized brief
 * (`executive-brief_<lang>.md`), and any `article.<lang>.md` is ignored.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';

import type { Language } from './types/language.js';
import {
  LANGUAGES,
  ROOT_DIR,
  aggregateAnalysis,
  DAILY_DIR,
} from './render-lib/index.js';
import { renderArticlePages } from './render-lib/article-pages.js';

const __filename = fileURLToPath(import.meta.url);
const execFileAsync = promisify(execFile);

interface CliOptions {
  readonly date?: string;
  readonly subfolder?: string;
  readonly langs: readonly Language[];
  readonly all: boolean;
  readonly quiet: boolean;
}

function parseLangArg(raw: string | undefined, fallback: readonly Language[]): readonly Language[] {
  if (!raw) return fallback;
  if (raw === 'all') return LANGUAGES;
  if (raw === 'core') return ['en', 'sv'];
  const set = new Set<Language>();
  for (const token of raw.split(',').map((t) => t.trim()).filter(Boolean)) {
    if (!(LANGUAGES as readonly string[]).includes(token)) {
      throw new Error(`Unknown language: ${token}`);
    }
    set.add(token as Language);
  }
  return [...set];
}

function parseArgs(argv: readonly string[]): CliOptions {
  let date: string | undefined;
  let subfolder: string | undefined;
  let rawLangs: string | undefined;
  let all = false;
  let quiet = false;
  let coreOnly = false;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--date') date = argv[++i];
    else if (a === '--subfolder' || a === '--sub') subfolder = argv[++i];
    else if (a === '--lang' || a === '--langs') rawLangs = argv[++i];
    else if (a === '--core') coreOnly = true;
    else if (a === '--all') all = true;
    else if (a === '--quiet') quiet = true;
  }
  const langs = coreOnly ? (['en', 'sv'] as const) : parseLangArg(rawLangs, ['en', 'sv']);
  return { date, subfolder, langs, all, quiet };
}

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

interface RenderCase {
  readonly date: string;
  readonly subfolder: string;
}

function locateArticleMd(date: string, subfolder: string): string | null {
  const base = path.join(ROOT_DIR, 'analysis', 'daily', date, subfolder);
  const primary = path.join(base, 'article.md');
  if (fs.existsSync(primary)) return primary;
  return null;
}

function allCaseDates(): RenderCase[] {
  if (!fs.existsSync(DAILY_DIR)) return [];
  const out: RenderCase[] = [];
  const dateDirs = fs.readdirSync(DAILY_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(e.name))
    .map((e) => e.name)
    .sort();
  for (const date of dateDirs) {
    const dateDir = path.join(DAILY_DIR, date);
    const discoverSubfolders = (dir: string, prefix: string): void => {
      const entries = fs.readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory());
      for (const entry of entries) {
        const subfolder = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (locateArticleMd(date, subfolder)) out.push({ date, subfolder });
        discoverSubfolders(path.join(dir, entry.name), subfolder);
      }
    };
    discoverSubfolders(dateDir, '');
  }
  return out;
}

async function renderOne(
  rc: RenderCase,
  langs: readonly Language[],
  quiet: boolean,
): Promise<number> {
  const pages = await renderArticlePages({ root: ROOT_DIR, ...rc, languages: langs });
  for (const page of pages) {
    const outPath = path.join(ROOT_DIR, page.path);
    ensureDir(path.dirname(outPath));
    fs.writeFileSync(outPath, page.html, 'utf8');
    if (!quiet) console.log(`✅ ${page.path}`);
  }
  return pages.length;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.all) {
    const cases = allCaseDates();
    const total = await renderAllParallel(cases, args.langs);
    console.log(`\n📝 Rendered ${total} article HTML file(s) across ${cases.length} subfolder(s).`);
    return;
  }

  if (!args.date || !args.subfolder) {
    console.error('Usage: render-articles.ts --date YYYY-MM-DD --subfolder <name> [--lang en,sv]');
    console.error('   or: render-articles.ts --all [--lang all|core|en,sv]');
    process.exitCode = 1;
    return;
  }

  if (!locateArticleMd(args.date, args.subfolder)) {
    const subAbs = path.join(DAILY_DIR, args.date, args.subfolder);
    if (fs.existsSync(subAbs)) {
      const result = aggregateAnalysis({
        subfolderAbsPath: subAbs,
        subfolderRepoRelPath: `analysis/daily/${args.date}/${args.subfolder}`,
        date: args.date,
        subfolder: args.subfolder,
      });
      fs.writeFileSync(path.join(subAbs, 'article.md'), result.markdown, 'utf8');
      if (!args.quiet) console.log(`📦 Auto-aggregated missing article.md (${result.artifactsUsed.length} artifacts)`);
    } else {
      console.error(`❌ No analysis folder at ${subAbs} and no article.md found.`);
      process.exitCode = 1;
      return;
    }
  }

  await renderOne({ date: args.date, subfolder: args.subfolder }, args.langs, args.quiet);
}

/**
 * Render every discovered subfolder in parallel using a bounded pool of
 * child processes.
 *
 * The per-subfolder render (`renderOne`) is pure CPU work — the
 * remark/micromark markdown→HTML pipeline (`renderMarkdownToHtml`) runs
 * synchronously and never yields to the event loop, so in-process
 * `Promise.all` concurrency provides zero speedup. Real parallelism
 * requires separate processes.
 *
 * Each subfolder is independent (read-only `analysis/daily/**` inputs,
 * distinct `news/<date>-<sub>-<lang>.html` outputs), so we fan out by
 * re-invoking this same CLI in single-subfolder mode
 * (`--date <d> --subfolder <s> --lang <langs>`) through a pool capped at
 * the machine's core count. This reuses the exact, already-correct render
 * path — no duplicated logic and no worker-thread/tsx-loader coupling.
 */
async function renderAllParallel(
  cases: readonly RenderCase[],
  langs: readonly Language[],
): Promise<number> {
  const concurrency = Math.max(1, os.cpus().length);
  const langsArg = langs.join(',');
  let next = 0;
  let total = 0;

  const runOne = async (rc: RenderCase): Promise<number> => {
    const cliArgs = [
      __filename,
      '--date', rc.date,
      '--subfolder', rc.subfolder,
      '--lang', langsArg,
      '--quiet',
    ];
    try {
      await execFileAsync('npx', ['tsx', ...cliArgs], { cwd: ROOT_DIR, maxBuffer: 16 * 1024 * 1024 });
      return langs.length;
    } catch (err) {
      console.error(`❌ Failed to render ${rc.date}/${rc.subfolder}:`, err instanceof Error ? err.message : err);
      process.exitCode = 1;
      return 0;
    }
  };

  const worker = async (): Promise<void> => {
    while (next < cases.length) {
      const rc = cases[next++];
      total += await runOne(rc);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return total;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
