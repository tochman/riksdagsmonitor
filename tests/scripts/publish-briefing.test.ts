/**
 * @module tests/scripts/publish-briefing
 * @description The `publish-briefing` command line (unit U7): it needs
 * `--file` and `--week`, fails a bad file before any request, publishes and
 * emails over the wired adapters with exit code 0, and exits with 2 when a
 * delivery failed (AC8.5.3).
 */

import { describe, expect, it, vi } from 'vitest';
import { runPublishBriefingCli } from '../../scripts/publish-briefing/index.js';
import type { JobFetch } from '../../scripts/send-alerts/cli.js';

const NOW = new Date('2026-12-07T08:00:00Z');
const ENV = {
  SUPABASE_URL: 'https://project.supabase.example',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  RESEND_API_KEY: 're_test_key',
  EMAIL_FROM: 'Riksdagsmonitor <briefings@example.org>',
  SITE_ORIGIN: 'https://riksdagsmonitor.com',
};
const FILE = ['---', 'title_en: Budget week', 'title_sv: Budgetveckan', '---', '<!-- en -->', 'The budget passed.', '<!-- sv -->', 'Budgeten klubbades.'].join('\n');

function jsonReply(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

/**
 * Supabase and Resend behind one fake fetch; `resendStatus` decides the
 * email answer. `email_deliveries` keeps the rows written to it, one per
 * account, like its unique key per issue and account.
 */
function backend(resendStatus = 200) {
  const deliveries = new Map<string, Record<string, unknown>>();
  return vi.fn<JobFetch>(async (url, init) => {
    if (url.startsWith('https://api.resend.com/')) return resendStatus === 200 ? jsonReply(200, { id: 'em_1' }) : jsonReply(resendStatus, { name: 'validation_error', message: 'bad' });
    if (url.includes('/auth/v1/admin/users/')) return jsonReply(200, { email: 'reader@example.org' });
    if (url.includes('/rest/v1/briefing_issues') && init.method === 'POST') {
      return jsonReply(201, [{ id: 'issue-1', week: '2026-W50', title_en: 'Budget week', title_sv: 'Budgetveckan', body_en: 'The budget passed.', body_sv: 'Budgeten klubbades.', published_at: NOW.toISOString(), recipients_recorded_at: null }]);
    }
    if (url.includes('/rest/v1/subscriptions')) return jsonReply(200, [{ account_id: 'acct-1', status: 'active', current_period_end: '2027-01-01T00:00:00Z' }]);
    if (url.includes('/rest/v1/email_deliveries')) {
      if (init.method === 'POST') {
        const parsed: unknown = JSON.parse(String(init.body));
        const rows = (Array.isArray(parsed) ? parsed : [parsed]) as Record<string, unknown>[];
        for (const row of rows) deliveries.set(String(row.account_id), row);
        return jsonReply(201, rows);
      }
      return jsonReply(200, [...deliveries.values()]);
    }
    return jsonReply(200, []);
  });
}

function io(fetchFn: JobFetch, file = FILE) {
  return { env: ENV, fetch: fetchFn, readFile: vi.fn(async () => file), now: () => NOW, stdout: vi.fn(), stderr: vi.fn(), sleep: async () => {} };
}

describe('runPublishBriefingCli', () => {
  it('needs --file and --week', async () => {
    const fetchFn = backend();
    const streams = io(fetchFn);
    expect(await runPublishBriefingCli(['--week', '2026-W50'], streams)).toBe(1);
    expect(streams.stderr).toHaveBeenCalledWith(expect.stringContaining('--file'));
    expect(await runPublishBriefingCli(['--file', 'briefing.md'], streams)).toBe(1);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('fails a bad file before any request, naming the field', async () => {
    const fetchFn = backend();
    const streams = io(fetchFn, FILE.replace('title_en: Budget week\n', ''));
    expect(await runPublishBriefingCli(['--file', 'briefing.md', '--week', '2026-W50'], streams)).toBe(1);
    expect(streams.stderr).toHaveBeenCalledWith(expect.stringContaining('title_en'));
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('publishes the issue, emails the active subscribers and exits with 0', async () => {
    const fetchFn = backend();
    const streams = io(fetchFn);
    expect(await runPublishBriefingCli(['--file', 'briefing.md', '--week', '2026-W50'], streams)).toBe(0);
    expect(streams.readFile).toHaveBeenCalledWith('briefing.md');
    const resend = fetchFn.mock.calls.filter(([url]) => url.startsWith('https://api.resend.com/'));
    expect(resend).toHaveLength(1);
    expect(JSON.parse(resend[0][1].body ?? '{}').subject).toBe('Riksdagsmonitor weekly briefing, 2026-W50: Budget week');
    expect(streams.stdout).toHaveBeenCalledWith(expect.stringContaining('"sent":1'));
  });

  it('exits with 2 when a delivery failed, after logging it', async () => {
    const fetchFn = backend(422);
    const streams = io(fetchFn);
    expect(await runPublishBriefingCli(['--file', 'briefing.md', '--week', '2026-W50'], streams)).toBe(2);
    expect(streams.stderr).toHaveBeenCalledWith(expect.stringContaining('email_send_failed'));
    expect(streams.stderr.mock.calls.flat().join('\n')).not.toContain('reader@example.org');
  });
});
