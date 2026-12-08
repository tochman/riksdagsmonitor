/**
 * @module interface-text/cli
 * @description Command-line runner for the interface-text checks.
 *
 * ```
 * npx tsx scripts/check-interface-text.ts            # build mode (prebuild)
 * npx tsx scripts/check-interface-text.ts --release  # release mode (release.yml)
 * ```
 *
 * Options: `--release`; `--locales <dir>` (default
 * `src/browser/i18n/locales`); `--records <dir>` (default `i18n`).
 *
 * Exit codes: 0 when the texts pass; 1 when a check fails, with one line
 * per finding naming the key and/or language; 2 for an unknown option or
 * a missing or malformed record file.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runInterfaceTextChecks, type CheckMode } from './index.js';
import { loadInterfaceTexts, type InterfaceTexts } from './records.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Default folder of the 14 interface locale files. */
export const DEFAULT_LOCALES_DIR = join(REPO_ROOT, 'src', 'browser', 'i18n', 'locales');
/** Default folder of the text records. */
export const DEFAULT_RECORDS_DIR = join(REPO_ROOT, 'i18n');

/** Where the CLI writes; the console by default. */
export interface CliIo {
  out(line: string): void;
  err(line: string): void;
}

const CONSOLE_IO: CliIo = {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
};

interface CliOptions {
  readonly mode: CheckMode;
  readonly localesDir: string;
  readonly recordsDir: string;
}

class UsageError extends Error {}

function parseArgs(argv: readonly string[]): CliOptions {
  let mode: CheckMode = 'build';
  let localesDir = DEFAULT_LOCALES_DIR;
  let recordsDir = DEFAULT_RECORDS_DIR;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--release') {
      mode = 'release';
    } else if (arg === '--locales' || arg === '--records') {
      const value = argv[++i];
      if (!value) throw new UsageError(`${arg} needs a folder`);
      if (arg === '--locales') localesDir = resolve(value);
      else recordsDir = resolve(value);
    } else {
      throw new UsageError(`unknown option ${arg}`);
    }
  }
  return { mode, localesDir, recordsDir };
}

/** Run the checks for `argv` and return the exit code. */
export function runCli(argv: readonly string[], io: CliIo = CONSOLE_IO): number {
  let options: CliOptions;
  let texts: InterfaceTexts;
  try {
    options = parseArgs(argv);
    texts = loadInterfaceTexts({ localesDir: options.localesDir, recordsDir: options.recordsDir });
  } catch (err) {
    io.err(`check-interface-text: ${err instanceof Error ? err.message : String(err)}`);
    io.err('Usage: check-interface-text [--release] [--locales <dir>] [--records <dir>]');
    return 2;
  }

  const findings = runInterfaceTextChecks(texts, options.mode);
  if (findings.length === 0) {
    io.out(`Interface texts: ${options.mode} checks passed.`);
    return 0;
  }
  io.err(`Interface texts: ${options.mode} checks failed with ${findings.length} finding(s):`);
  for (const finding of findings) io.err(`  - [${finding.check}] ${finding.message}`);
  if (options.mode === 'release') {
    io.err('Record native checks in i18n/native-checks.json and approvals in i18n/copy-approvals.json (see TRANSLATION_GUIDE.md).');
  }
  return 1;
}
