/**
 * @module Scripts/SendAlerts/Cli
 * @description Command-line wiring of the nightly alerts job (unit U7), and
 * the wiring both email jobs share (`publish-briefing` reuses it).
 *
 * The jobs run in GitHub Actions with five secrets
 * ({@link JOB_SECRETS}); a missing one stops the job before any request.
 * Every external service is reached through one `fetch`: Supabase's REST
 * API and Auth admin API with the service-role key, and Resend. Log lines
 * are JSON: information to stdout, errors to stderr. No email address is
 * ever printed.
 *
 * Usage: `npx tsx scripts/send-alerts.ts [--index data/search-index.json]`
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFile } from 'node:fs/promises';

import type { SearchIndexFile } from '../../src/browser/shared/analytics/search.js';
import { createAlertStore, createRestClient, type RestClient } from '../../supabase/functions/_shared/alerts/store.js';
import { createDeliveryLog } from '../../supabase/functions/_shared/briefings/store.js';
import type { Logger } from '../../supabase/functions/_shared/http.js';
import { createAuthAdminDirectory, type NotifierDeps } from '../../supabase/functions/_shared/notify/notifier.js';
import { createResendPort } from '../../supabase/functions/_shared/notify/resend.js';
import type { SignalStore } from '../../supabase/functions/_shared/ops/signals.js';
import { sendAlerts } from './index.js';

/** The `fetch` the jobs use for every service; Web `fetch` satisfies it. */
export type JobFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Everything a job touches outside itself, replaceable in tests. */
export interface JobIo {
  env: Record<string, string | undefined>;
  fetch: JobFetch;
  readFile(path: string): Promise<string>;
  now(): Date;
  stdout(line: string): void;
  stderr(line: string): void;
  sleep?: (ms: number) => Promise<void>;
}

/** The GitHub secrets both email jobs need. */
export const JOB_SECRETS = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'RESEND_API_KEY', 'EMAIL_FROM', 'SITE_ORIGIN'] as const;

export type JobConfig = Record<(typeof JOB_SECRETS)[number], string>;

export const DEFAULT_INDEX_PATH = 'data/search-index.json';

/** The job's secrets, or the name of the first missing one. */
export function readJobConfig(env: JobIo['env']): { ok: true; config: JobConfig } | { ok: false; missing: string } {
  const config: Partial<JobConfig> = {};
  for (const name of JOB_SECRETS) {
    const value = env[name]?.trim();
    if (!value) return { ok: false, missing: name };
    config[name] = value;
  }
  return { ok: true, config: config as JobConfig };
}

/** The value after `--name`, if any. */
export function readOption(argv: readonly string[], name: string): string | undefined {
  const position = argv.indexOf(`--${name}`);
  const value = position >= 0 ? argv[position + 1] : undefined;
  return value && !value.startsWith('--') ? value : undefined;
}

/** JSON log lines tagged with the job name. */
export function jobLogger(io: JobIo, job: string): Logger {
  const line = (level: string, message: string, fields: Record<string, unknown> = {}): string => JSON.stringify({ level, job, message, ...fields });
  return {
    error: (message, fields) => io.stderr(line('error', message, fields)),
    info: (message, fields) => io.stdout(line('info', message, fields)),
  };
}

/** U1's signal store over the REST client (the jobs have no Supabase SDK). */
export function createRestSignalStore(rest: RestClient): SignalStore {
  return {
    async insert(event) {
      const written = await rest.insert('signal_events', { kind: event.kind, outcome: event.outcome, at: event.at.toISOString() });
      if (!written.ok) throw new Error(written.error.message);
    },
    async listSince() {
      throw new Error('listSince is not used by the email jobs');
    },
  };
}

/** The REST client and the Notifier, wired over `io.fetch`. */
export function createJobPorts(config: JobConfig, io: JobIo, logger: Logger): { rest: RestClient; notifier: NotifierDeps } {
  const rest = createRestClient({ url: config.SUPABASE_URL, serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY, fetch: io.fetch });
  const notifier: NotifierDeps = {
    email: createResendPort({ apiKey: config.RESEND_API_KEY, from: config.EMAIL_FROM, fetch: io.fetch, ...(io.sleep ? { sleep: io.sleep } : {}) }),
    directory: createAuthAdminDirectory({ url: config.SUPABASE_URL, serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY, fetch: io.fetch }),
    log: createDeliveryLog(rest),
    signals: createRestSignalStore(rest),
    logger,
    now: () => io.now(),
  };
  return { rest, notifier };
}

async function loadIndex(io: JobIo, path: string): Promise<Pick<SearchIndexFile, 'entries'> | null> {
  try {
    const parsed = JSON.parse(await io.readFile(path)) as { entries?: unknown };
    return Array.isArray(parsed.entries) ? (parsed as Pick<SearchIndexFile, 'entries'>) : null;
  } catch {
    return null;
  }
}

/** Runs the alerts job; returns the exit status (0 sent, 2 some failed, 1 not run). */
export async function runSendAlertsCli(argv: readonly string[], io: JobIo): Promise<number> {
  const read = readJobConfig(io.env);
  if (!read.ok) {
    io.stderr(`[send-alerts] missing secret ${read.missing}`);
    return 1;
  }
  const indexPath = readOption(argv, 'index') ?? DEFAULT_INDEX_PATH;
  const index = await loadIndex(io, indexPath);
  if (!index) {
    io.stderr(`[send-alerts] cannot read the search index at ${indexPath}`);
    return 1;
  }
  const logger = jobLogger(io, 'send-alerts');
  const { rest, notifier } = createJobPorts(read.config, io, logger);
  const outcome = await sendAlerts({
    store: createAlertStore(rest),
    notifier,
    index,
    now: () => io.now(),
    logger,
    siteOrigin: read.config.SITE_ORIGIN,
    ...(io.sleep ? { sleep: io.sleep } : {}),
  });
  if (!outcome.ok) {
    io.stderr(`[send-alerts] ${outcome.message}`);
    return outcome.exitCode;
  }
  io.stdout(JSON.stringify({ job: 'send-alerts', ...outcome.summary }));
  return outcome.exitCode;
}

/** The real process: environment, global `fetch`, the file system and the console. */
export function nodeIo(): JobIo {
  return {
    env: process.env,
    fetch: (url, init) => fetch(url, init),
    readFile: (path) => readFile(path, 'utf8'),
    now: () => new Date(),
    stdout: (line) => console.log(line),
    stderr: (line) => console.error(line),
  };
}
