/**
 * @module DashboardFramework/Copy
 * @description The Copy and Copy citation buttons (US-0106 U1, US1.1,
 * refined mockups Q6, accessibility check A20). A button copies plain text to
 * the clipboard; a polite status line says what was copied and the button
 * reads "Copied" for 2 seconds while focus stays on it. Where the clipboard is
 * missing or refuses, the text is put in a read-only field beside the button
 * and selected, so the reader can copy it themselves.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyIcon, el } from './dom.js';
import type { ViewContext } from './types.js';

/** How long a button reads "Copied". */
export const COPIED_MS = 2000;

/** What a Copy button copies and says. */
export interface CopyButtonOptions {
  /** The visible label ("Copy", "Copy citation"). */
  readonly label: string;
  /** A fuller accessible name, when the visible label alone is not enough. */
  readonly ariaLabel?: string;
  readonly testId: string;
  /** The text to copy, worked out when the button is used. */
  readonly text: () => string;
  /** The status message once `copied` is on the clipboard. */
  readonly announce: (copied: string) => string;
  /** The shared polite status line. */
  readonly status: HTMLElement;
  readonly context: ViewContext;
}

function say(status: HTMLElement, message: string): void {
  // Cleared first, so the same message is announced again.
  status.textContent = '';
  status.textContent = message;
}

/** Put `text` in a read-only field after `button`, then focus and select it. */
function selectInField(button: HTMLElement, text: string, context: ViewContext): HTMLTextAreaElement {
  const next = button.nextElementSibling;
  const field = next instanceof HTMLTextAreaElement && next.classList.contains('rm-copy-fallback')
    ? next
    : el('textarea', {
      class: 'rm-copy-fallback',
      readonly: '',
      rows: '3',
      'aria-label': context.text('dashboardFramework.copy.fallback'),
      'data-testid': 'dashboard-copy-fallback',
    });
  if (field !== next) button.after(field);
  field.value = text;
  field.focus();
  field.setSelectionRange(0, text.length);
  return field;
}

/** A Copy button. */
export function copyButton(options: CopyButtonOptions): HTMLButtonElement {
  const { context, status } = options;
  const attrs: Record<string, string> = { type: 'button', class: 'rm-copy-button', 'data-testid': options.testId };
  if (options.ariaLabel) attrs['aria-label'] = options.ariaLabel;
  const button = el('button', attrs);
  const label = el('span', { class: 'rm-copy-label' }, options.label);
  button.append(copyIcon(), label);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const showCopied = (): void => {
    label.textContent = context.text('dashboardFramework.copy.done');
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = options.label;
    }, COPIED_MS);
  };

  const copy = async (): Promise<void> => {
    const text = options.text();
    const clipboard = (navigator as { clipboard?: { writeText?: (data: string) => Promise<void> } }).clipboard;
    if (typeof clipboard?.writeText === 'function') {
      try {
        await clipboard.writeText(text);
        showCopied();
        say(status, options.announce(text));
        return;
      } catch (error) {
        console.warn('Copy to the clipboard was refused; the text is selected instead:', error);
      }
    }
    selectInField(button, text, context);
    say(status, context.text('dashboardFramework.copy.fallback'));
  };

  button.addEventListener('click', () => {
    void copy();
  });
  return button;
}
