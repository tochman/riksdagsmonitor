/**
 * @module generate-news-indexes/template/client-script-runtime/filtering
 * @description Filter chrome (updateFilterChrome) + clearAllFilters
 * fragment. The dispatcher `filterArticles` lives in `./search.ts`
 * alongside the URL-param restorer so search + sort wiring sits together.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** Kind checkboxes, filter chrome (active-count badge), counts and reset. */
export const FILTERING = `
    // The kinds ticked in the kind filter (U4). None ticked means every kind.
    function kindBoxes() {
      return Array.from(document.querySelectorAll('input[name="kind"]'));
    }

    function selectedKinds() {
      return kindBoxes().filter(function (box) { return box.checked; }).map(function (box) { return box.value; });
    }

    // Each kind's count, for the articles in the interface language.
    function updateKindCounts() {
      kindBoxes().forEach(function (box) {
        var n = articles.filter(function (a) { return a.type === box.value; }).length;
        var el = document.querySelector('[data-rm-kind-count="' + box.value + '"]');
        if (el) el.textContent = '(' + n.toLocaleString(LOCALE_CODE) + ')';
      });
    }

    // The active-count badge shows how many filters are set away from
    // their defaults.
    function updateFilterChrome() {
      const topicFilter = document.getElementById('filter-topic').value;
      const sortFilter = document.getElementById('filter-sort').value;
      const searchInput = document.getElementById('search-input').value.trim();

      let activeCount = selectedKinds().length;
      if (topicFilter !== 'all') activeCount++;
      if (sortFilter !== 'date-desc') activeCount++;
      if (searchInput) activeCount++;

      const countBadge = document.getElementById('filter-active-count');
      if (countBadge) {
        countBadge.textContent = activeCount > 0 ? '(' + activeCount + ')' : '';
        countBadge.hidden = activeCount === 0;
      }
    }

    // "Clear search" in the no-match state resets every filter (AC3.1.3).
    function clearAllFilters() {
      const topicEl = document.getElementById('filter-topic');
      const sortEl = document.getElementById('filter-sort');
      const searchEl = document.getElementById('search-input');
      kindBoxes().forEach(function (box) { box.checked = false; });
      if (topicEl) topicEl.value = 'all';
      if (sortEl) sortEl.value = 'date-desc';
      if (searchEl) searchEl.value = '';
      filterArticles();
      if (searchEl) searchEl.focus();
    }
`;
