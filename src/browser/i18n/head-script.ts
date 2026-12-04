/**
 * @module I18n/HeadScript
 * @description Inline `<head>` script that sets `<html lang>` and `dir`
 * before any stylesheet or module runs, so dashboards (which read
 * `<html lang>` once at start-up) and CSS see the visitor's language.
 * It mirrors {@link ../languages.js#resolveLanguage}.
 *
 * While a non-English page waits for its translations the body stays hidden
 * (see `.rm-i18n-pending` in styles.css); the module removes the class once
 * text is applied, and the script removes it after 3 s regardless.
 *
 * @license Apache-2.0
 */

export const LANGUAGE_HEAD_SCRIPT = `(function(){var L=['en','sv','da','no','fi','de','fr','es','nl','ar','he','ja','ko','zh'],K='riksdagsmonitor-lang',h=document.documentElement,l=null;function n(t){if(!t)return null;var p=String(t).toLowerCase().split(/[-_]/)[0];if(p==='nb'||p==='nn')p='no';return L.indexOf(p)>-1?p:null}try{l=n(new URLSearchParams(location.search).get('lang'));if(l){try{localStorage.setItem(K,l)}catch(e){}}if(!l){try{l=n(localStorage.getItem(K))}catch(e){}}if(!l){var b=navigator.languages||[navigator.language];for(var i=0;i<b.length&&!l;i++)l=n(b[i])}}catch(e){}l=l||'en';h.lang=l==='no'?'nb':l;h.dir=(l==='ar'||l==='he')?'rtl':'ltr';h.setAttribute('data-rm-lang',l);if(l!=='en'){h.classList.add('rm-i18n-pending');setTimeout(function(){h.classList.remove('rm-i18n-pending')},3000)}})();`;
