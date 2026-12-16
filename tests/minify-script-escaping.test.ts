/**
 * @module tests/minify-script-escaping
 * @description Guards the page minifier `scripts/minify-dist.ts` runs on every
 * published page. `html-minifier-next` before 7.5.2 (GHSA-34rq-ghfm-r98r)
 * decoded a backslash-u003C escape inside JSON data blocks, so safely escaped
 * text became a real `<script>` tag on the published page.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { minify } from 'minify';

describe('page minifier', () => {
  let folder = '';

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'minify-'));
  });

  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it('keeps an escaped "<" escaped inside a JSON data block', async () => {
    const headline = '</script><script>alert(1)</script>';
    const data = JSON.stringify({ headline }, null, 1).replaceAll('<', '\\u003C');
    expect(data).not.toContain('<');
    const file = join(folder, 'page.html');
    writeFileSync(file, `<!DOCTYPE html><html lang="en"><head><title>Page</title><script type="application/ld+json">${data}</script></head><body><p>Text</p></body></html>`);
    const html = await minify(file);
    const scripts = new DOMParser().parseFromString(html, 'text/html').querySelectorAll('script');
    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0]?.textContent ?? '')).toEqual({ headline });
  });
});
