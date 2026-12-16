/**
 * @module tests/workflows/api-forwarding
 * @description Contract test of `/api/*` on the site's own address (US-0906):
 * Netlify forwards it to the Supabase functions, the sign-in email links back
 * to it, and the weekly security scan never calls it.
 */

import fs from 'node:fs';

import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

const SITE = 'https://riksdagsmonitor.netlify.app';

/** The file without its comment lines. */
const settings = (file: string): string => fs.readFileSync(file, 'utf8').split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');

describe('netlify.toml', () => {
  it('forwards /api/* to the functions of the project, on the same address', () => {
    const rules = settings('netlify.toml').split('[[redirects]]').slice(1);
    expect(rules).toHaveLength(1);
    const values = Object.fromEntries([...rules[0].split('[[')[0].matchAll(/^\s*(\w+) = "?([^"\n]+)"?$/gm)].map(([, name, value]) => [name, value]));
    // 200 is a rewrite: the browser stays on the site, so the cookies are sent.
    expect(values).toEqual({
      from: '/api/*',
      to: 'https://sgjqjmsrxdpoesejfqea.supabase.co/functions/v1/:splat',
      status: '200',
      force: 'true',
    });
  });
});

describe('the sign-in email', () => {
  const config = settings('supabase/config.toml');

  it.each(['magic_link', 'confirmation'])('uses the template of this repository for %s', (kind) => {
    const section = config.split(`[auth.email.template.${kind}]`)[1]?.split('\n[')[0] ?? '';
    expect(section).toContain('content_path = "./supabase/templates/sign-in-link.html"');
    expect(section).toMatch(/subject = ".+"/);
  });

  it('links to the callback with the token hash it reads', () => {
    const html = fs.readFileSync('supabase/templates/sign-in-link.html', 'utf8');
    const links = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) {
      const url = new URL(href
        .replace('{{ .RedirectTo }}', `${SITE}/api/auth-callback?returnTo=%2Fmembers%2F`)
        .replace('{{ .TokenHash }}', 'hash-1')
        .replaceAll('&amp;', '&'));
      expect(url.origin + url.pathname).toBe(`${SITE}/api/auth-callback`);
      expect(Object.fromEntries(url.searchParams)).toEqual({ returnTo: '/members/', token_hash: 'hash-1', type: 'email' });
    }
    expect(html).not.toContain('.ConfirmationURL');
  });
});

describe('the weekly security scan', () => {
  const workflow = load(fs.readFileSync('.github/workflows/zap-scan.yml', 'utf8')) as { jobs: { 'zap-scan': { steps: { name: string; with?: Record<string, string> }[] } } };
  const options = workflow.jobs['zap-scan'].steps.find((step) => step.name === 'ZAP Scan')?.with?.cmd_options ?? '';
  const excluded = new RegExp(/globalexcludeurl\.url_list\.url\(0\)\.regex=(\S+)/.exec(options)?.[1] ?? '(?!)');

  it.each(['/api/auth-sign-in', '/api/stripe-webhook?x=1', '/sign-in/', '/sv/sign-in/?error=link_expired'])('never calls %s', (path) => {
    expect(options).toContain('globalexcludeurl.url_list.url(0).enabled=true');
    expect(excluded.test(SITE + path)).toBe(true);
  });

  it.each(['/', '/sv/', '/docs/api/index.html', '/feed/v1/index.json', '/members/'])('still scans %s', (path) => {
    expect(excluded.test(SITE + path)).toBe(false);
  });

  it('opens no browser that fills in forms', () => {
    expect(options.split(' ')).not.toContain('-j');
  });
});
