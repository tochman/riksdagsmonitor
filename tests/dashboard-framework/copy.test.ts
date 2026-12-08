/**
 * @file tests/dashboard-framework/copy.test.ts
 * @description Copy and Copy citation (US-0106 U1; US1.1; refined mockups
 * Q6; accessibility check A20). Copy puts the figure with its data date and
 * source on the clipboard, a polite status line says what was copied, and the
 * button reads "Copied" for 2 seconds. Without a clipboard the text is
 * selected in a read-only field. Copy citation behaves the same. The figure
 * buttons carry their full accessible names.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import { partsOptions, partsView } from './parts-fixture.js';

const FIGURE_TEXT = 'dashboardFramework.copyText.figure value=210 label=Votes cast '
  + 'url=riksdagsmonitor.com/dashboards/parties.html date=June 18, 2025';
const CITATION_TEXT = 'dashboardFramework.cite.line name=dashboardViews.testView.title '
  + 'url=riksdagsmonitor.com/dashboards/parties.html date=June 18, 2025';

let container: HTMLElement;
let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;
const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

function setClipboard(value: unknown): void {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
}

const figureCopy = (): HTMLButtonElement => container.querySelector<HTMLButtonElement>('button[data-testid="dashboard-figure-copy"]')!;
const citationCopy = (): HTMLButtonElement => container.querySelector<HTMLButtonElement>('button[data-testid="dashboard-citation-copy"]')!;
const status = (): HTMLElement => container.querySelector<HTMLElement>('[data-rm-part="copy-status"]')!;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('Chart', undefined);
  writeText = vi.fn<(text: string) => Promise<void>>(async () => undefined);
  setClipboard({ writeText });
  container = document.createElement('section');
  document.body.append(container);
  await renderDashboard(partsView(), container, partsOptions());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (original) Object.defineProperty(navigator, 'clipboard', original);
  else Reflect.deleteProperty(navigator, 'clipboard');
  document.body.replaceChildren();
});

describe('Copy', () => {
  it('puts the figure with its date and source on the clipboard, and a polite status line says what was copied', async () => {
    figureCopy().click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(FIGURE_TEXT));
    await vi.waitFor(() => expect(status().textContent).toBe(`dashboardFramework.copy.copiedFigure text=${FIGURE_TEXT}`));
    expect(status().getAttribute('role')).toBe('status');
    expect(document.activeElement === figureCopy() || document.activeElement === document.body).toBe(true);
  });

  it('reads "Copied" for 2 seconds, then "Copy" again', async () => {
    expect(figureCopy().textContent).toBe('dashboardFramework.copy.button');
    figureCopy().click();
    await vi.waitFor(() => expect(figureCopy().textContent).toBe('dashboardFramework.copy.done'));
    vi.advanceTimersByTime(1900);
    expect(figureCopy().textContent).toBe('dashboardFramework.copy.done');
    vi.advanceTimersByTime(200);
    expect(figureCopy().textContent).toBe('dashboardFramework.copy.button');
  });

  it('selects the text in a read-only field when there is no clipboard', async () => {
    setClipboard(undefined);
    figureCopy().click();
    await vi.waitFor(() => expect(container.querySelector('textarea[readonly]')).not.toBeNull());
    const field = container.querySelector<HTMLTextAreaElement>('textarea[readonly]')!;
    expect(field.value).toBe(FIGURE_TEXT);
    expect(document.activeElement).toBe(field);
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(FIGURE_TEXT.length);
    expect(field.getAttribute('aria-label')).toBe('dashboardFramework.copy.fallback');
    expect(status().textContent).toBe('dashboardFramework.copy.fallback');
  });

  it('copies the citation the same way', async () => {
    citationCopy().click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(CITATION_TEXT));
    await vi.waitFor(() => expect(status().textContent).toBe('dashboardFramework.copy.copiedCitation'));
    expect(citationCopy().textContent).toBe('dashboardFramework.copy.done');
    vi.advanceTimersByTime(2100);
    expect(citationCopy().textContent).toBe('dashboardFramework.copy.citation');
  });

  it('gives each button its full accessible name, with the icon hidden', () => {
    expect(figureCopy().getAttribute('aria-label')).toBe('dashboardFramework.copy.label value=210 label=Votes cast');
    expect(citationCopy().textContent).toBe('dashboardFramework.copy.citation');
    expect(citationCopy().hasAttribute('aria-label')).toBe(false);
    for (const button of [figureCopy(), citationCopy()]) {
      expect(button.getAttribute('type')).toBe('button');
      expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
