/**
 * Anti-flash theme initialiser for Riksdagsmonitor pages.
 *
 * Runs synchronously before first paint to set the `data-theme` attribute
 * on `<html>` and prevent a flash of the wrong theme.
 *
 * Light is the default (AC1.6.1): a saved choice under the storage key
 * `riksdagsmonitor-theme` wins, otherwise the page is light. The system
 * colour-scheme preference is deliberately not followed. The theme switch
 * (`src/browser/frame/theme-switch.ts`) uses the same key.
 *
 * @module js/theme-init
 */
(function () {
  var key = 'riksdagsmonitor-theme';
  var t = null;
  try { t = localStorage.getItem(key); } catch (_e) { /* storage blocked: use the default */ }
  if (t !== 'dark' && t !== 'light') {
    if (t !== null) { try { localStorage.removeItem(key); } catch (_e) { /* storage blocked: nothing to clean */ } }
    t = 'light';
  }
  document.documentElement.setAttribute('data-theme', t);
}());
