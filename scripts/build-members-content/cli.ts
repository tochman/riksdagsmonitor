/**
 * @module Scripts/BuildMembersContent/Cli
 * @description Command line of the nightly members' content job (unit U8).
 *
 * The job runs in GitHub Actions with two secrets, {@link MEMBERS_JOB_SECRETS};
 * a missing one stops it before any request. One `fetch` reaches the
 * Riksdag open-data API (paced, see `riksdag-votes.ts`) and Supabase
 * Storage (service role). Log lines are JSON.
 *
 * Usage: `npx tsx scripts/build-members-content.ts [--cia-dir cia-data]`
 *
 * Exit status: 0 every file uploaded; 2 some members or uploads failed (each
 * named on stderr, the rest uploaded); 1 not run (missing secret or source).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { createMembersStorage } from '../../supabase/functions/_shared/members/storage.js';
import { buildMembersContent } from './index.js';
import { createRiksdagVoteClient } from './riksdag-votes.js';

/** The `fetch` the job uses for every service; Web `fetch` satisfies it. */
export type MembersJobFetch = (
  url: string,
  init: { method: 'GET' | 'POST' | 'DELETE'; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> }>;

export interface MembersJobIo {
  env: Record<string, string | undefined>;
  fetch: MembersJobFetch;
  readFile(path: string): Promise<string>;
  now(): Date;
  stdout(line: string): void;
  stderr(line: string): void;
  sleep(ms: number): Promise<void>;
}

/** The GitHub secrets the job needs; no other secret is read. */
export const MEMBERS_JOB_SECRETS = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const;

export const DEFAULT_CIA_DIR = 'cia-data';

function readCiaDir(argv: readonly string[]): string {
  const index = argv.indexOf('--cia-dir');
  return index >= 0 && argv[index + 1] ? argv[index + 1] : DEFAULT_CIA_DIR;
}

function missingSecret(env: MembersJobIo['env']): string | null {
  return MEMBERS_JOB_SECRETS.find((name) => !env[name]?.trim()) ?? null;
}

/** Runs the job and returns the exit status. */
export async function runBuildMembersContentCli(argv: readonly string[], io: MembersJobIo): Promise<number> {
  const missing = missingSecret(io.env);
  if (missing) {
    io.stderr(`build-members-content: missing secret ${missing}`);
    return 1;
  }
  const ciaDir = readCiaDir(argv);
  const storage = createMembersStorage({
    url: io.env.SUPABASE_URL?.trim() ?? '',
    serviceRoleKey: io.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '',
    fetch: io.fetch,
  });
  const votes = createRiksdagVoteClient({ fetch: io.fetch, sleep: io.sleep, clock: () => io.now().getTime() });
  try {
    const outcome = await buildMembersContent({
      votes,
      storage,
      readSource: (file) => io.readFile(join(ciaDir, file)),
      now: io.now,
      log: { info: io.stdout, error: io.stderr },
    });
    for (const failed of outcome.failedMembers) io.stderr(`build-members-content: no history for ${failed.name} (${failed.personId}): ${failed.detail}`);
    for (const failed of outcome.failedUploads) io.stderr(`build-members-content: upload of ${failed.path} failed: ${failed.detail}`);
    return outcome.failedMembers.length > 0 || outcome.failedUploads.length > 0 ? 2 : 0;
  } catch (error) {
    io.stderr(`build-members-content: not run: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

/** The real process: environment, `fetch`, files, clock and timers. */
export function nodeIo(): MembersJobIo {
  return {
    env: process.env,
    fetch: (url, init) => fetch(url, init),
    readFile: (path) => readFile(path, 'utf8'),
    now: () => new Date(),
    stdout: (line) => console.log(line),
    stderr: (line) => console.error(line),
    sleep: (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms)),
  };
}
