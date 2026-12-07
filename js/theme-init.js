/**
 * Anti-flash theme initialiser for Riksdagsmonitor pages.
 *
 * Runs synchronously before first paint to set the `data-theme` attribute
 * on `<html>` and prevent a flash of the wrong theme. Every theme rule in
 * the stylesheet keys on that attribute; no rule reads the computer's
 * colour-scheme setting directly (US1.11, ADR-004).
 *
 * A saved choice under the storage key `riksdagsmonitor-theme` wins. With
 * no valid saved choice, the computer's `prefers-color-scheme` setting
 * picks the starting theme (FR4.1); a browser that cannot report it starts
 * light. An invalid saved value is removed. The theme switch
 * (`src/browser/frame/theme-switch.ts`) uses the same key.
 *
 * Inlined into every page by `scripts/shared/theme-init.ts`.
 *
 * @module js/theme-init
 */
(function () {
  var key = 'riksdagsmonitor-theme';
  var t = null;
  try { t = localStorage.getItem(key); } catch (_e) { /* storage blocked: use the computer setting */ }
  if (t !== 'dark' && t !== 'light') {
    if (t !== null) { try { localStorage.removeItem(key); } catch (_e) { /* storage blocked: nothing to clean */ } }
    t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', t);
}());
