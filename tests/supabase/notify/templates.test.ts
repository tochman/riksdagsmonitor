/**
 * @module tests/supabase/notify/templates
 * @description The email templates (unit U7): English and Swedish alert
 * subjects, every inserted value HTML-escaped (a `<script>` in a query or a
 * title stays text), only `https` item links, the plain-text part, and the
 * footer saying why the email was sent with a link to `/account/`.
 */

import { describe, expect, it } from 'vitest';
import { escapeHtml } from '../../../supabase/functions/_shared/notify/escape.js';
import { renderAlertDigest } from '../../../supabase/functions/_shared/notify/templates/alert-digest.js';
import { briefingSwedishUrl, renderBriefing } from '../../../supabase/functions/_shared/notify/templates/briefing.js';

const ORIGIN = 'https://riksdagsmonitor.com';
const ITEM = { id: 'vote:A', kind: 'vote' as const, title: 'FiU22 Finansiell stabilitet', url: 'https://data.riksdagen.se/votering/A/html', publishedOn: '2026-12-05' };

describe('escapeHtml', () => {
  it('escapes the five HTML-special characters', () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });
});

describe('renderAlertDigest', () => {
  it('writes the English subject, the items and the plain-text part', () => {
    const email = renderAlertDigest({ language: 'en', query: 'finansiell', items: [ITEM], totalNew: 1, siteOrigin: ORIGIN });
    expect(email.subject).toBe('New for your saved search "finansiell": 1 item');
    expect(email.html).toContain('<a href="https://data.riksdagen.se/votering/A/html">FiU22 Finansiell stabilitet</a>');
    expect(email.html).toContain('<html lang="en">');
    expect(email.text).toContain('FiU22 Finansiell stabilitet');
    expect(email.text).toContain('https://data.riksdagen.se/votering/A/html');
    expect(email.text).not.toContain('<');
  });

  it('writes the Swedish subject and plural, and says how many more there are', () => {
    const email = renderAlertDigest({ language: 'sv', query: 'skatt', items: [ITEM, { ...ITEM, id: 'vote:B' }], totalNew: 25, siteOrigin: ORIGIN });
    expect(email.subject).toBe('Nytt i din sparade sökning "skatt": 25 träffar');
    expect(email.html).toContain('<html lang="sv">');
    expect(email.html).toContain('och 23 till');
    expect(email.html).toContain(`href="${ORIGIN}/members/saved-searches/"`);
  });

  it('escapes every inserted value, including a script in the query or a title', () => {
    const email = renderAlertDigest({
      language: 'en',
      query: '<script>alert(1)</script>',
      items: [{ ...ITEM, title: '<script>steal()</script> & "more"' }],
      totalNew: 1,
      siteOrigin: ORIGIN,
    });
    expect(email.html).not.toContain('<script');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(email.html).toContain('&lt;script&gt;steal()&lt;/script&gt; &amp; &quot;more&quot;');
    expect(email.subject).not.toMatch(/[\r\n]/);
  });

  it('links only https items; any other address is shown as text', () => {
    const email = renderAlertDigest({ language: 'en', query: 'x y', items: [{ ...ITEM, url: 'javascript:alert(1)' }], totalNew: 1, siteOrigin: ORIGIN });
    expect(email.html).not.toContain('javascript:');
    expect(email.html).toContain('FiU22 Finansiell stabilitet');
  });

  it('ends with a footer saying why it was sent and linking to the account page', () => {
    for (const language of ['en', 'sv'] as const) {
      const email = renderAlertDigest({ language, query: 'budget', items: [ITEM], totalNew: 1, siteOrigin: ORIGIN });
      expect(email.html).toContain(`href="${ORIGIN}/account/"`);
      expect(email.text).toContain(`${ORIGIN}/account/`);
    }
    const en = renderAlertDigest({ language: 'en', query: 'budget', items: [ITEM], totalNew: 1, siteOrigin: ORIGIN });
    expect(en.text).toContain('You get this email because you saved the search "budget" on Riksdagsmonitor.');
  });
});

describe('renderBriefing', () => {
  it('sends the English issue with a link to the Swedish version, escaped, with the footer', () => {
    const email = renderBriefing({
      week: '2026-W50',
      titleEn: 'Budget <week>',
      bodyEn: '## The vote\n\nThe **budget** passed. See [the vote](https://data.riksdagen.se/votering/A/html).\n\n- One\n- <b>Two</b>\n\n[bad](javascript:alert(1))',
      siteOrigin: ORIGIN,
    });
    expect(email.subject).toBe('Riksdagsmonitor weekly briefing, 2026-W50: Budget <week>');
    expect(email.html).toContain('Budget &lt;week&gt;');
    expect(email.html).toContain('<h2>The vote</h2>');
    expect(email.html).toContain('The <strong>budget</strong> passed.');
    expect(email.html).toContain('<a href="https://data.riksdagen.se/votering/A/html">the vote</a>');
    expect(email.html).toContain('<li>&lt;b&gt;Two&lt;/b&gt;</li>');
    expect(email.html).not.toContain('javascript:');
    expect(briefingSwedishUrl(ORIGIN, '2026-W50')).toBe(`${ORIGIN}/members/briefings/?week=2026-W50&lang=sv`);
    expect(email.html).toContain(`href="${ORIGIN}/members/briefings/?week=2026-W50&amp;lang=sv"`);
    expect(email.html).toContain(`href="${ORIGIN}/account/"`);
    expect(email.text).toContain('The budget passed. See the vote (https://data.riksdagen.se/votering/A/html).');
    expect(email.text).toContain('You get this email because you subscribe to Riksdagsmonitor.');
  });
});
