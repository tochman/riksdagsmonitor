/**
 * @module Shared/FallbackUI
 * @description Centralized fallback UI renderers for dashboard error and loading states.
 * Provides consistent error and loading state presentation with optional retry capability.
 *
 * @intelligence Intelligence platform resilience layer — standardised fallback states
 * (error cards, loading skeletons) ensure uninterrupted intelligence consumption even when
 * individual data sources fail. Each component degrades gracefully without disrupting other
 * dashboard panels.
 *
 * @business User experience consistency — unified error and loading states prevent user
 * frustration and reduce support requests. Retry buttons maximise data recovery rate.
 *
 * @marketing Developer experience asset — reusable fallback components reduce time-to-market
 * for new dashboard panels and maintain visual consistency across all 14 language variants.
 */

/**
 * Replace the contents of `container` with an accessible error card.
 * An optional `retryFn` receives a retry button the user can click.
 * An optional `retryLabel` overrides the default "Retry" button text for localised UIs.
 */
export function renderErrorFallback(
  container: HTMLElement,
  message = 'Data temporarily unavailable',
  retryFn?: () => void,
  retryLabel = 'Retry',
): void {
  container.innerHTML = '';

  const card = document.createElement('div');
  card.className = 'fallback-error-card error-message dashboard-error';
  card.setAttribute('role', 'alert');
  card.setAttribute('aria-live', 'assertive');

  const icon = document.createElement('span');
  icon.className = 'fallback-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '⚠';

  const text = document.createElement('p');
  text.className = 'fallback-message';
  text.textContent = message;

  card.appendChild(icon);
  card.appendChild(text);

  if (retryFn) {
    const btn = document.createElement('button');
    btn.className = 'fallback-retry-btn';
    btn.type = 'button';
    btn.textContent = retryLabel;
    btn.addEventListener('click', retryFn);
    card.appendChild(btn);
  }

  container.appendChild(card);
}

/** The failed-state box shown in place of each chart, keyed by the chart's element. */
const chartFailures = new WeakMap<HTMLElement, HTMLElement>();

/**
 * Show the failed state in place of one chart (US-0106 U3, US2.1): `target`
 * (its canvas, drawing area or list) is hidden and the accessible error card
 * from {@link renderErrorFallback} follows it, with a Try again button that
 * calls `retry`. Nothing is drawn in the chart's place. Showing it again for
 * the same chart replaces the earlier box.
 */
export function renderChartFailure(
  target: HTMLElement,
  message: string,
  retry: () => void,
  retryLabel: string,
): HTMLElement {
  clearChartFailure(target);
  const holder = document.createElement('div');
  holder.className = 'chart-failure';
  holder.setAttribute('data-testid', 'chart-failure');
  target.hidden = true;
  target.insertAdjacentElement('afterend', holder);
  renderErrorFallback(holder, message, retry, retryLabel);
  holder.querySelector('button')?.setAttribute('data-testid', 'chart-failure-retry');
  chartFailures.set(target, holder);
  return holder;
}

/** Take away the failed state {@link renderChartFailure} showed for `target`, if any. */
export function clearChartFailure(target: HTMLElement): void {
  const holder = chartFailures.get(target);
  if (!holder) return;
  holder.remove();
  target.hidden = false;
  chartFailures.delete(target);
}

/**
 * Replace the contents of `container` with a CSS-only skeleton loading animation.
 * The optional `loadingLabel` allows localized ARIA text for screen readers.
 */
export function renderLoadingFallback(container: HTMLElement, loadingLabel = 'Loading…'): void {
  container.innerHTML = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'fallback-loading-skeleton';
  wrapper.setAttribute('role', 'status');
  wrapper.setAttribute('aria-live', 'polite');
  wrapper.setAttribute('aria-label', loadingLabel);

  for (let i = 0; i < 3; i++) {
    const bar = document.createElement('div');
    bar.className = 'skeleton-bar';
    wrapper.appendChild(bar);
  }

  container.appendChild(wrapper);
}
