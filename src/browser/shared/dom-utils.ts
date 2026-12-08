/**
 * @module Shared/DomUtils
 * @description Shared DOM utility functions for dashboard components.
 * Provides loading states, error display, and accessibility helpers.

 *
 * @intelligence Intelligence presentation layer — standardized loading states, error recovery displays, and accessibility helpers ensuring WCAG 2.1 AA compliance across all intelligence dashboard components.
 *
 * @business User experience consistency — loading skeletons and error states prevent user frustration during data acquisition. Accessibility compliance (WCAG 2.1 AA) is a legal requirement for government clients and a competitive advantage.
 *
 * @marketing Inclusive design asset — accessibility compliance enables marketing to government agencies (mandatory WCAG requirement), educational institutions, and disability advocacy organizations. Demonstrates corporate social responsibility.
 * */

/**
 * Show a loading spinner overlay inside a container.
 */
export function showLoadingState(container: HTMLElement, message = 'Loading data...'): void {
  let overlay = container.querySelector('.chart-loading-overlay') as HTMLElement | null;
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'chart-loading-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    container.style.position = 'relative';
    container.appendChild(overlay);
  }
  overlay.innerHTML = `
    <div class="loading-spinner" aria-hidden="true"></div>
    <p>${message}</p>
  `;
  overlay.style.display = 'flex';
}

/**
 * Show an empty state message inside a container.
 */
export function showEmptyState(container: HTMLElement, message = 'No data available'): void {
  let overlay = container.querySelector('.chart-loading-overlay') as HTMLElement | null;
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'chart-loading-overlay';
    overlay.setAttribute('role', 'status');
    container.style.position = 'relative';
    container.appendChild(overlay);
  }
  overlay.innerHTML = `<p class="empty-message">${message}</p>`;
  overlay.style.display = 'flex';
}

/**
 * Show an error state message inside a container.
 */
export function showErrorState(container: HTMLElement, message = 'Failed to load data'): void {
  let overlay = container.querySelector('.chart-loading-overlay') as HTMLElement | null;
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'chart-loading-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'assertive');
    container.style.position = 'relative';
    container.appendChild(overlay);
  }
  overlay.innerHTML = `<p class="error-message" role="alert">${message}</p>`;
  overlay.style.display = 'flex';
}

/**
 * Hide all state overlays in a container.
 */
export function hideStateOverlays(container: HTMLElement): void {
  const overlay = container.querySelector('.chart-loading-overlay') as HTMLElement | null;
  if (overlay) {
    overlay.style.display = 'none';
  }
}

/**
 * Format a number with locale-appropriate separators.
 */
export function formatNumber(value: number, locale = 'sv-SE'): string {
  return new Intl.NumberFormat(locale).format(value);
}

/**
 * Format a number as percentage.
 */
export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

/**
 * Debounce a function call.
 */
export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Detect the current interface language. Prefers `data-rm-lang`, which the
 * i18n head script sets to the supported code (Norwegian is `no`, while
 * `<html lang>` carries the BCP-47 tag `nb`), then `<html lang>`.
 */
export function detectLanguage(): string {
  const html = document.documentElement;
  const lang = (html.getAttribute('data-rm-lang') || html.lang || 'en').toLowerCase().split('-')[0] || 'en';
  return lang === 'nb' || lang === 'nn' ? 'no' : lang;
}

// ─── Data Source Disclaimer ──────────────────────────────────────────────────

/**
 * Data source type for dashboard disclaimers. Only live data is ever shown:
 * the `synthetic` and `mock` values went with the last dashboards that made
 * up data in place of a failed file (US-0106 U3); a failed file now shows the
 * failed state instead.
 */
export type DataSourceType = 'live';

/** The disclaimer's icon and text for each data source type. */
const DATA_SOURCE_LABELS: Readonly<Record<DataSourceType, { icon: string; text: string }>> = {
  live: { icon: '✅', text: 'Live data loaded from CIA Platform CSV exports' },
};

/**
 * Show a data source disclaimer banner inside a dashboard container.
 * Informs users that the data is live, from the CIA Platform CSV exports.
 */
export function showDataSourceDisclaimer(
  container: HTMLElement,
  sourceType: DataSourceType,
): void {
  const existing = container.querySelector('.data-source-disclaimer');
  if (existing) existing.remove();

  const disclaimer = document.createElement('div');
  disclaimer.className = `data-source-disclaimer data-source-${sourceType}`;
  disclaimer.setAttribute('role', 'status');

  const { icon, text } = DATA_SOURCE_LABELS[sourceType];
  disclaimer.textContent = `${icon} ${text}`;

  const heading = container.querySelector('h2, h3');
  if (heading) {
    heading.insertAdjacentElement('afterend', disclaimer);
  } else {
    container.prepend(disclaimer);
  }
}

/**
 * Announce a data point to screen readers via live region.
 */
export function announceToScreenReader(message: string): void {
  let region = document.getElementById('sr-announcements');
  if (!region) {
    region = document.createElement('div');
    region.id = 'sr-announcements';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.className = 'sr-only';
    document.body.appendChild(region);
  }
  region.textContent = message;
}
