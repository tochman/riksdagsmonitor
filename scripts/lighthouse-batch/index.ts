/**
 * @module lighthouse-batch
 * @description The Lighthouse batch over the built site (US-0405 U9, US2.3
 * AC2.3.1 and AC2.3.2, NFR1). It serves `dist/` with `vite preview` on port
 * 4174, measures mobile performance and accessibility on one page per page
 * kind (`--sample`) or on every built page (`--all`), writes
 * `builds/lighthouse/results.json` (or, with `--baseline`,
 * `tests/design-foundation/lighthouse-baseline.json`) and prints the pages
 * below 90 and the pages that dropped from the baseline.
 *
 * Options: `--sample | --all` (one is required), `--baseline`, `--strict`
 * (exit 1 when a page is below 90 or could not be measured), `--port <n>`,
 * `--dist <dir>` (another build folder, for example a baseline worktree).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { samplePagesOf, SIDE_BY_SIDE_PATH } from '../side-by-side-checklist/index.js';
import { listBuiltPages, samplePerKind, type BuiltPage } from './pages.js';
import {
  CATEGORIES,
  compareToBaseline,
  isLighthouseFile,
  toLighthouseResult,
  type Category,
  type ComparedPage,
  type FailedPage,
  type LighthouseFile,
  type LighthouseReport,
  type LighthouseResult,
} from './result.js';

/** The port the batch serves the build on (Cypress uses 4173). */
export const BATCH_PORT = 4174;
export const RESULTS_PATH = 'builds/lighthouse/results.json';
export const BASELINE_PATH = 'tests/design-foundation/lighthouse-baseline.json';
const OLDER_NEWS_PATH = 'tests/design-foundation/older-news-baseline.json';

/** What every Lighthouse run is asked for. */
export interface LighthouseOptions {
  readonly formFactor: 'mobile';
  readonly onlyCategories: readonly Category[];
}

const OPTIONS: LighthouseOptions = { formFactor: 'mobile', onlyCategories: [...CATEGORIES] };

export interface PreviewServer {
  readonly origin: string;
  stop(): Promise<void>;
}

/** Everything the batch touches outside itself, so tests can replace it. */
export interface BatchDeps {
  readonly root: string;
  readonly distDir: string;
  runLighthouse(url: string, options: LighthouseOptions): Promise<LighthouseReport>;
  startServer(options: { readonly port: number; readonly distDir: string }): Promise<PreviewServer>;
  gitCommit(): string;
  lighthouseVersion(): string;
  now(): Date;
  readFile(file: string): string | null;
  writeFile(file: string, text: string): void;
  log(line: string): void;
}

interface BatchArgs {
  readonly mode: 'sample' | 'all';
  readonly baseline: boolean;
  readonly strict: boolean;
  readonly port: number;
  readonly distDir: string | null;
}

const USAGE = 'Usage: npm run lighthouse:batch -- --sample | --all [--baseline] [--strict] [--port <n>] [--dist <dir>]';

function parseArgs(argv: readonly string[]): BatchArgs | string {
  const sample = argv.includes('--sample');
  const all = argv.includes('--all');
  if (sample === all) return 'Choose exactly one of --sample and --all.';
  const valueOf = (flag: string): string | undefined => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const portText = valueOf('--port');
  const port = portText === undefined ? BATCH_PORT : Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return `Invalid --port: ${String(portText)}`;
  const distDir = valueOf('--dist') ?? null;
  return { mode: sample ? 'sample' : 'all', baseline: argv.includes('--baseline'), strict: argv.includes('--strict'), port, distDir };
}

/** The older articles (`older-news-baseline.json`), which the page-kind table needs. */
function readOlderNews(deps: BatchDeps): ReadonlySet<string> {
  const text = deps.readFile(path.join(deps.root, OLDER_NEWS_PATH));
  if (text === null) return new Set();
  const parsed: unknown = JSON.parse(text);
  const pages = typeof parsed === 'object' && parsed !== null ? (parsed as { pages?: unknown }).pages : undefined;
  return new Set(typeof pages === 'object' && pages !== null ? Object.keys(pages) : []);
}

/** The sample pages `side-by-side.json` names, shared with the Cypress conformance spec. */
function readSamplePages(deps: BatchDeps): ReturnType<typeof samplePagesOf> {
  const text = deps.readFile(path.join(deps.root, SIDE_BY_SIDE_PATH));
  return text === null ? {} : samplePagesOf(JSON.parse(text));
}

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const plural = (n: number, word: string): string => `${n} ${n === 1 ? word : `${word}s`}`;
const byUrl = <T extends { readonly pageUrl: string }>(a: T, b: T): number => a.pageUrl.localeCompare(b.pageUrl);

async function measureAll(
  targets: readonly BuiltPage[],
  server: PreviewServer,
  deps: BatchDeps,
  run: string,
): Promise<{ results: LighthouseResult[]; failed: FailedPage[] }> {
  const results: LighthouseResult[] = [];
  const failed: FailedPage[] = [];
  for (const [i, page] of targets.entries()) {
    const step = `[${i + 1}/${targets.length}] ${page.pageUrl}`;
    try {
      const report = await deps.runLighthouse(`${server.origin}${page.pageUrl}`, OPTIONS);
      const result = toLighthouseResult(report, { pageKind: page.pageKind, run });
      results.push({ ...result, pageUrl: page.pageUrl });
      deps.log(`${step}  performance ${result.performance}  accessibility ${result.accessibility}`);
    } catch (error) {
      failed.push({ pageUrl: page.pageUrl, pageKind: page.pageKind, error: errorText(error), run });
      deps.log(`${step}  failed: ${errorText(error)}`);
    }
  }
  return { results: results.sort(byUrl), failed: failed.sort(byUrl) };
}

function readBaseline(deps: BatchDeps): LighthouseFile | null {
  const text = deps.readFile(path.join(deps.root, BASELINE_PATH));
  if (text === null) return null;
  const parsed: unknown = JSON.parse(text);
  return isLighthouseFile(parsed) ? parsed : null;
}

function printSummary(file: LighthouseFile, baseline: LighthouseFile | null, deps: BatchDeps): number {
  const comparison = compareToBaseline(file.results, baseline ? baseline.results : null);
  const line = (p: ComparedPage): string => {
    const before = p.baseline ? `  (baseline ${p.baseline.performance} / ${p.baseline.accessibility})` : '';
    return `  ${p.pageUrl}  performance ${p.performance}  accessibility ${p.accessibility}${before}`;
  };
  deps.log('');
  deps.log(`Measured ${plural(file.results.length, 'page')}; ${plural(file.failed.length, 'page')} failed.`);
  file.failed.forEach((f) => deps.log(`  ${f.pageUrl}  ${f.error}`));
  deps.log(`${plural(comparison.below90.length, 'page')} below 90.`);
  comparison.below90.forEach((p) => deps.log(line(p)));
  if (baseline) {
    deps.log(`${plural(comparison.dropped.length, 'page')} dropped from the baseline (${baseline.run.commit}).`);
    comparison.dropped.forEach((p) => deps.log(line(p)));
  }
  return comparison.below90.length;
}

/** Run the batch; resolves to the exit code (2 usage, 1 strict failure, 0 otherwise). */
export async function runBatch(argv: readonly string[], baseDeps: BatchDeps): Promise<number> {
  const args = parseArgs(argv);
  if (typeof args === 'string') {
    baseDeps.log(`${args}\n${USAGE}`);
    return 2;
  }
  const deps: BatchDeps = args.distDir ? { ...baseDeps, distDir: path.resolve(args.distDir) } : baseDeps;
  const list = listBuiltPages(deps.distDir, readOlderNews(deps));
  const targets = args.mode === 'sample' ? samplePerKind(list.pages, readSamplePages(deps)) : list.pages;
  const measuredAt = deps.now().toISOString();
  const server = await deps.startServer({ port: args.port, distDir: deps.distDir });
  try {
    const { results, failed } = await measureAll(targets, server, deps, measuredAt);
    const file: LighthouseFile = {
      schemaVersion: 1,
      kind: args.baseline ? 'baseline' : 'results',
      run: { id: measuredAt, commit: deps.gitCommit(), measuredAt, lighthouseVersion: deps.lighthouseVersion(), formFactor: 'mobile', mode: args.mode },
      results,
      failed,
    };
    const out = path.join(deps.root, args.baseline ? BASELINE_PATH : RESULTS_PATH);
    deps.writeFile(out, `${JSON.stringify(file, null, 2)}\n`);
    deps.log(`Wrote ${out}`);
    const below = printSummary(file, args.baseline ? null : readBaseline(deps), deps);
    return args.strict && (below > 0 || failed.length > 0) ? 1 : 0;
  } finally {
    await server.stop();
  }
}

const require = createRequire(import.meta.url);

/** Run the Lighthouse CLI on one URL and parse its JSON report. */
function runLighthouseCli(url: string, options: LighthouseOptions): Promise<LighthouseReport> {
  const cli = require.resolve('lighthouse/cli/index.js');
  const args = [
    cli,
    url,
    '--output=json',
    '--output-path=stdout',
    '--quiet',
    `--form-factor=${options.formFactor}`,
    `--only-categories=${options.onlyCategories.join(',')}`,
    '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage',
  ];
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, { maxBuffer: 256 * 1024 * 1024, timeout: 180_000 }, (error, stdout, stderr) => {
      try {
        resolve(JSON.parse(stdout) as LighthouseReport);
      } catch {
        reject(new Error(`Lighthouse failed for ${url}: ${error ? error.message : 'no report'} ${stderr.slice(-500)}`.trim()));
      }
    });
  });
}

/** Serve a build folder with `vite preview`, with the project's Vite config. */
async function startVitePreview(root: string, options: { readonly port: number; readonly distDir: string }): Promise<PreviewServer> {
  const { preview } = await import('vite');
  const server = await preview({
    root,
    logLevel: 'error',
    build: { outDir: options.distDir },
    preview: { port: options.port, strictPort: true, host: '127.0.0.1', open: false },
  });
  return { origin: `http://127.0.0.1:${options.port}`, stop: () => server.close() };
}

/** The commit of the repository holding the build folder, marked `-dirty` when it has uncommitted changes. */
function gitCommitOf(dir: string): string {
  const git = (...args: string[]): string => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  const sha = git('rev-parse', 'HEAD');
  return git('status', '--porcelain', '--untracked-files=no') ? `${sha}-dirty` : sha;
}

/** The real dependencies, rooted at the project folder. */
export function realDeps(root: string): BatchDeps {
  return {
    root,
    distDir: path.join(root, 'dist'),
    runLighthouse: runLighthouseCli,
    startServer: (options) => startVitePreview(root, options),
    gitCommit() {
      return gitCommitOf(this.distDir);
    },
    lighthouseVersion: () => (require('lighthouse/package.json') as { version: string }).version,
    now: () => new Date(),
    readFile: (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null),
    writeFile: (file, text) => {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text);
    },
    log: (line) => {
      console.log(line);
    },
  };
}

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Run the batch with the given command-line arguments; resolves to the exit code. */
export async function runCli(argv: readonly string[]): Promise<number> {
  return runBatch(argv, realDeps(PROJECT_ROOT));
}
