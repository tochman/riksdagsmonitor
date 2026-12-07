/**
 * @module Tests/PublicPages/SubscribeDirectionA
 * @description The Subscribe page in the Direction A layout (U7, US1.9
 * AC1.9.1, FR2.4): the plan choice first, then the ruled compare table;
 * the Continue button in the Subscribe colours, so the dark theme gives
 * #8fb0ff with #15191f text; copy that sells the interactive dashboards
 * and never claims exclusive or private data (ADR-002); a labelled email
 * field with a 3:1 border; and every script hook kept.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { describe, it, expect } from 'vitest';

import { renderSubscribeBody } from '../../scripts/generate-content-pages/subscribe.js';
import en from '../../src/browser/i18n/locales/en.json';
import sv from '../../src/browser/i18n/locales/sv.json';
import { contrastRatio } from '../design-foundation/css-tokens.js';
import { declsFor, expectHooks, expectNoInlineStyles, parse, resolveToken, text } from './member-pages-test-utils.js';

const doc = parse(renderSubscribeBody());
const page = doc.querySelector('#billing-subscribe')!;

describe('Subscribe page (U7, AC1.9.1)', () => {
  it('shows the two plans as a choice with price and period, then the compare table as a ruled .rm-table', () => {
    const plans = page.querySelector('fieldset.rm-billing-plans')!;
    const options = [...plans.querySelectorAll('label.rm-billing-plan')];
    expect(options).toHaveLength(2);
    expect(options.map((o) => text(o.querySelector('.rm-billing-price')))).toEqual(['€9 a month', '€90 a year']);
    const table = page.querySelector('table')!;
    expect(plans.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.classList.contains('rm-table')).toBe(true);
    expect(table.querySelectorAll('thead th[scope="col"]')).toHaveLength(3);
    for (const row of table.querySelectorAll('tbody tr')) {
      expect(row.querySelector('th[scope="row"]')).not.toBeNull();
      const cells = [...row.querySelectorAll('td')];
      expect(cells.map((c) => c.getAttribute('data-label'))).toEqual(['Free', 'Subscriber']);
      // The label follows the interface language through the i18n attribute hook.
      expect(cells.map((c) => c.getAttribute('data-i18n-attr'))).toEqual(['data-label:billing.compare.free', 'data-label:billing.compare.subscriber']);
    }
    expectNoInlineStyles(page);
  });

  it('keeps every Subscribe hook exactly as often as before', () => {
    expectHooks(doc, 'subscribe');
  });

  it('colours Continue with the Subscribe tokens, #8fb0ff on #15191f in the dark theme (FR2.4)', () => {
    const button = page.querySelector('[data-rm-billing-continue]')!;
    expect(button.classList.contains('rm-button--subscribe')).toBe(true);
    const rule = declsFor('.rm-button.rm-button--subscribe');
    expect(rule.get('background')).toBe('var(--rm-color-subscribe)');
    expect(rule.get('color')).toBe('var(--rm-color-on-subscribe)');
    expect(resolveToken(rule.get('background')!, 'dark')).toBe('#8fb0ff');
    expect(resolveToken(rule.get('color')!, 'dark')).toBe('#15191f');
    expect(resolveToken(rule.get('background')!, 'light')).toBe('#1f45b5');
    expect(resolveToken(rule.get('color')!, 'light')).toBe('#ffffff');
  });

  it('describes the interactive dashboards and never claims exclusive or private data (ADR-002)', () => {
    const lead = text(page.querySelector('[data-i18n="billing.subscribe.lead"]'));
    expect(lead).toMatch(/interactive/i);
    expect(lead).toMatch(/dashboards/i);
    expect(page.querySelector('[data-i18n="billing.compare.rows.subscriberDashboards"]')).not.toBeNull();
    const texts: Array<[string, string]> = [
      ['page', text(page)],
      ['en lead', en.billing.subscribe.lead],
      ['sv lead', sv.billing.subscribe.lead],
      ...Object.entries(en.billing.compare.rows).map(([k, v]): [string, string] => [`en ${k}`, v]),
      ...Object.entries(sv.billing.compare.rows).map(([k, v]): [string, string] => [`sv ${k}`, v]),
    ];
    for (const [where, value] of texts) {
      expect(value, where).not.toMatch(/exclusive|exklusiv|private data|privata? data/i);
    }
  });

  it('gives the email field a visible label, help text tied with aria-describedby, and a 3:1 border', () => {
    const input = page.querySelector<HTMLInputElement>('#billing-email')!;
    const label = page.querySelector(`label[for="${input.id}"]`)!;
    expect(text(label)).toBe('Email address');
    expect(label.classList.contains('rm-visually-hidden')).toBe(false);
    const described = (input.getAttribute('aria-describedby') ?? '').split(/\s+/);
    expect(described).toContain('billing-email-help');
    expect(described).toContain('billing-email-error');
    expect(text(page.querySelector('#billing-email-help'))).not.toBe('');
    const border = declsFor('.rm-billing-field input').get('border') ?? '';
    const colour = /var\(--rm-[\w-]+\)/.exec(border)?.[0] ?? '';
    expect(colour).toBe('var(--rm-color-input-border)');
    for (const theme of ['light', 'dark'] as const) {
      const ratio = contrastRatio(resolveToken(colour, theme), resolveToken('var(--rm-color-ground)', theme));
      expect(ratio, theme).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives Continue and the plan choices a data-testid', () => {
    expect(page.querySelector('[data-rm-billing-continue]')?.getAttribute('data-testid')).toBe('subscribe-continue-button');
    expect(page.querySelector('input[value="monthly"]')?.getAttribute('data-testid')).toBe('subscribe-plan-monthly');
    expect(page.querySelector('input[value="yearly"]')?.getAttribute('data-testid')).toBe('subscribe-plan-yearly');
    expect(page.querySelector('#billing-email')?.getAttribute('data-testid')).toBe('subscribe-email-input');
  });
});
