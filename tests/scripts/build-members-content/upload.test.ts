/**
 * @module tests/scripts/build-members-content/upload
 * @description The nightly members' content job (unit U8, AC8.6.1,
 * AC8.11.1): every file is built completely before it is uploaded, so a
 * member whose votes cannot be read gets no upload and keeps yesterday's
 * file; the job then exits non-zero and names the members that failed.
 * The command line needs the two Supabase secrets and the CIA exports.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { buildMembersContent, type BuildDeps } from '../../../scripts/build-members-content/index.js';
import { runBuildMembersContentCli, type MembersJobFetch, type MembersJobIo } from '../../../scripts/build-members-content/cli.js';
import { toFile, uploadFile } from '../../../scripts/build-members-content/upload.js';
import type { RiksdagVoteClient } from '../../../scripts/build-members-content/riksdag-votes.js';
import type { MembersStorage } from '../../../supabase/functions/_shared/members/storage.js';
import page from '../../fixtures/members/voteringlista-page.json';

const FIXTURES = resolve(process.cwd(), 'tests/fixtures/members');
const SOURCES: Record<string, string> = {
  'view_riksdagen_politician_sample.csv': readFileSync(resolve(FIXTURES, 'politicians.csv'), 'utf8'),
  'view_riksdagen_committee_decisions.csv': readFileSync(resolve(FIXTURES, 'committee-decisions.csv'), 'utf8'),
};
// The fixture's two seated members are in the 2026–2030 term.
const NOW = new Date('2027-03-01T04:30:00Z');
const VOTES = [
  { voteId: 'v1', date: '2027-02-10', session: '2026/27', matter: 'FiU1', point: '1', subject: 'sakfrågan', vote: 'yes' as const },
];

function jobDeps(options: { failingMember?: string; failingUpload?: string } = {}) {
  const uploads: Array<{ path: string; body: string }> = [];
  const storage: Pick<MembersStorage, 'upload'> = {
    upload: vi.fn<MembersStorage['upload']>(async (path, body) => {
      if (path === options.failingUpload) return { ok: false, reason: 'unavailable', detail: 'HTTP 500' };
      uploads.push({ path, body });
      return { ok: true, value: null };
    }),
  };
  const votes: RiksdagVoteClient = {
    fetchMemberVotes: vi.fn<RiksdagVoteClient['fetchMemberVotes']>(async (personId) =>
      personId === options.failingMember ? { ok: false, reason: 'unavailable', detail: `${personId}: HTTP 503` } : { ok: true, votes: VOTES }),
  };
  const lines: string[] = [];
  const deps: BuildDeps = {
    votes,
    storage,
    readSource: async (file) => {
      const text = SOURCES[file];
      if (text === undefined) throw new Error(`missing ${file}`);
      return text;
    },
    now: () => NOW,
    log: { info: (line) => lines.push(line), error: (line) => lines.push(line) },
  };
  return { deps, uploads, votes, lines };
}

describe('toFile and uploadFile', () => {
  it('serialises the whole document before anything is sent, and reports a failed upload', async () => {
    const file = toFile('forecasts.json', { version: 1, committees: [] });
    expect(JSON.parse(file.body)).toEqual({ version: 1, committees: [] });
    const upload = vi.fn<MembersStorage['upload']>(async () => ({ ok: false, reason: 'unavailable', detail: 'HTTP 500' }));
    expect(await uploadFile({ upload }, file)).toEqual({ ok: false, detail: 'HTTP 500' });
    expect(upload).toHaveBeenCalledWith('forecasts.json', file.body);
  });
});

describe('buildMembersContent', () => {
  it('writes a history per seated member, the picker index and the forecasts', async () => {
    const { deps, uploads, votes } = jobDeps();
    const outcome = await buildMembersContent(deps);
    expect(outcome.failedMembers).toEqual([]);
    expect(uploads.map((upload) => upload.path).sort()).toEqual([
      'forecasts.json',
      'voting-history/0999000000001.json',
      'voting-history/0999000000002.json',
      'voting-history/index.json',
    ]);
    expect(votes.fetchMemberVotes).toHaveBeenCalledWith('0999000000001', ['2026/27']);
    const history = JSON.parse(uploads.find((upload) => upload.path === 'voting-history/0999000000001.json')!.body);
    expect(history).toMatchObject({ personId: '0999000000001', term: '2026–2030', votes: [{ voteId: 'v1', vote: 'yes' }] });
    const forecasts = JSON.parse(uploads.find((upload) => upload.path === 'forecasts.json')!.body);
    expect(forecasts.committees.map((committee: { committee: string }) => committee.committee)).toEqual(['FIU', 'UBU']);
  });

  it("uploads nothing for a member whose votes cannot be read, and names them", async () => {
    const { deps, uploads } = jobDeps({ failingMember: '0999000000002' });
    const outcome = await buildMembersContent(deps);
    expect(uploads.some((upload) => upload.path === 'voting-history/0999000000002.json')).toBe(false);
    expect(uploads.some((upload) => upload.path === 'voting-history/0999000000001.json')).toBe(true);
    expect(outcome.failedMembers).toEqual([{ personId: '0999000000002', name: 'Mitt Iperioden', detail: '0999000000002: HTTP 503' }]);
  });

  it('records a failed upload as a failure', async () => {
    const { deps } = jobDeps({ failingUpload: 'forecasts.json' });
    const outcome = await buildMembersContent(deps);
    expect(outcome.failedUploads).toEqual([{ path: 'forecasts.json', detail: 'HTTP 500' }]);
  });
});

/* -------------------------------------------------------------------------- */

function cliIo(env: Record<string, string | undefined>, options: { failRiksdag?: boolean } = {}) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const stored: string[] = [];
  const fetchFn = vi.fn<MembersJobFetch>(async (url) => {
    if (url.startsWith('https://data.riksdagen.se/')) {
      if (options.failRiksdag && url.includes('0999000000002')) return { ok: false, status: 503, json: async () => null, text: async () => '' };
      return { ok: true, status: 200, json: async () => page, text: async () => JSON.stringify(page) };
    }
    stored.push(url);
    return { ok: true, status: 200, json: async () => ({}), text: async () => '{}' };
  });
  const io: MembersJobIo = {
    env,
    fetch: fetchFn,
    readFile: async (path) => {
      const name = Object.keys(SOURCES).find((file) => path.endsWith(file));
      if (!name) throw new Error(`ENOENT: ${path}`);
      return SOURCES[name];
    },
    now: () => NOW,
    stdout: (line) => stdout.push(line),
    stderr: (line) => stderr.push(line),
    sleep: async () => undefined,
  };
  return { io, stdout, stderr, stored, fetchFn };
}

const ENV = { SUPABASE_URL: 'https://project-test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role-test' };

describe('runBuildMembersContentCli', () => {
  it('exits 0 after uploading every file', async () => {
    const { io, stored } = cliIo(ENV);
    expect(await runBuildMembersContentCli([], io)).toBe(0);
    expect(stored).toHaveLength(4);
    expect(stored.every((url) => url.startsWith('https://project-test.supabase.co/storage/v1/object/members/'))).toBe(true);
  });

  it('exits 2 and names the members that failed', async () => {
    const { io, stderr, stored } = cliIo(ENV, { failRiksdag: true });
    expect(await runBuildMembersContentCli([], io)).toBe(2);
    expect(stderr.join('\n')).toContain('Mitt Iperioden');
    expect(stored.some((url) => url.endsWith('voting-history/0999000000002.json'))).toBe(false);
  });

  it('exits 1 without running when a secret or a source file is missing', async () => {
    const missingSecret = cliIo({ SUPABASE_URL: ENV.SUPABASE_URL });
    expect(await runBuildMembersContentCli([], missingSecret.io)).toBe(1);
    expect(missingSecret.stderr.join('\n')).toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(missingSecret.fetchFn).not.toHaveBeenCalled();

    const noData = cliIo(ENV);
    noData.io.readFile = async (path) => {
      throw new Error(`ENOENT: ${path}`);
    };
    expect(await runBuildMembersContentCli(['--cia-dir', 'nowhere'], noData.io)).toBe(1);
    expect(noData.fetchFn).not.toHaveBeenCalled();
  });
});
