/**
 * @file tests/design-foundation/normalize-frame.test.ts
 * @description The static-page pass (`normalize-static-html-chrome`) puts
 * the Direction A frame on pages built ahead of time: a `main` without an id
 * gets `id="main"`, an existing id is kept, the skip link points at it, the
 * old header and footer are replaced, and a second run changes nothing.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { ensureMainId, refreshFrame } from '../../scripts/normalize-static-html-chrome/modern/migrate.js';
import type { ModernTarget } from '../../scripts/normalize-static-html-chrome/constants.js';

const RISK: ModernTarget = { file: 'dashboards/risk.html', lang: 'en', family: 'dashboard-slug', slug: 'risk' };

const page = (main: string): string => `<!DOCTYPE html>
<html lang="en">
<head><title>Risk</title></head>
<body class="rm-article-body rm-dashboard-page">
    <a class="skip-link" href="#main-content" data-i18n="dashboards.risk.skip_to_main_content">Skip to main content</a>
    <header class="rm-site-header" role="banner">
      <div class="rm-site-header-inner">
        <a class="rm-header-cta rm-header-cta-pi" href="../political-intelligence.html">Political Intelligence</a>
        <button id="theme-toggle" class="rm-theme-toggle" type="button">Theme</button>
      </div>
    </header>
    <div class="hero-banner" aria-hidden="true"><picture class="hero-banner-picture"></picture></div>
${main}
<footer role="contentinfo" class="site-footer" data-rm-static-footer="true"><p>Old footer</p></footer>
</body>
</html>`;

const parse = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');

describe('static pages get the frame', () => {
  it('gives a main with no id the id "main" and points the skip link at it', () => {
    expect(ensureMainId('<main role="main"><h1>x</h1></main>')).toEqual({ html: '<main id="main" role="main"><h1>x</h1></main>', mainId: 'main' });
    const doc = parse(refreshFrame(page('<main role="main"><h1>Risk</h1></main>'), RISK));
    expect(doc.querySelector('main')?.id).toBe('main');
    expect(doc.querySelector('a[data-rm-frame-item="skip"]')?.getAttribute('href')).toBe('#main');
  });

  it('keeps an existing main id and points the skip link at it', () => {
    const doc = parse(refreshFrame(page('<main id="main-content" role="main"><h1>Risk</h1></main>'), RISK));
    expect(doc.querySelector('main')?.id).toBe('main-content');
    expect(doc.querySelectorAll('a[href^="#main"]')).toHaveLength(1);
    expect(doc.querySelector('a[data-rm-frame-item="skip"]')?.getAttribute('href')).toBe('#main-content');
  });

  it('replaces the old header with the frame, marks the section, keeps the page body, and is idempotent', () => {
    const once = refreshFrame(page('<main id="main-content"><h1>Risk</h1></main>'), RISK);
    const doc = parse(once);
    expect(once).not.toContain('rm-header-cta');
    expect(once).not.toContain('class="rm-theme-toggle"');
    expect(doc.querySelectorAll('header')).toHaveLength(1);
    expect(doc.querySelector('header[data-rm-frame="header"] button[data-rm-theme-switch]')).not.toBeNull();
    expect(doc.querySelector('[aria-current="page"]')?.getAttribute('data-rm-frame-item')).toBe('dashboards');
    expect(doc.querySelector('.hero-banner')).not.toBeNull();
    expect(doc.querySelector('main h1')?.textContent).toBe('Risk');
    expect(refreshFrame(once, RISK)).toBe(once);
  });

  it('replaces the old footer with the frame footer', () => {
    const doc = parse(refreshFrame(page('<main id="main-content"></main>'), RISK));
    expect(doc.querySelectorAll('footer')).toHaveLength(1);
    expect(doc.querySelector('footer[data-rm-frame="footer"]')).not.toBeNull();
    expect(doc.body.textContent).not.toContain('Old footer');
  });
});
