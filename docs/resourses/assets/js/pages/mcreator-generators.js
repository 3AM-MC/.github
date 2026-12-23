(function () {
  'use strict';

  const { esc, t, observeReveal } = AM.ui;
  const filtersEl = document.getElementById('generators-filters');
  const countEl = document.getElementById('generators-count');
  const gridEl = document.getElementById('generators-grid');
  const LOADERS = ['fabric', 'forge'];

  function normalizeLoader(value) {
    const loader = String(value || '').toLowerCase();
    return LOADERS.indexOf(loader) !== -1 ? loader : 'all';
  }

  let activeLoader = normalizeLoader(AM.ui.readQuery('loader'));
  let renderSeq = 0;

  function renderFilters() {
    const ids = ['all'].concat(LOADERS);
    filtersEl.innerHTML = ids
      .map((id) => {
        const active = id === activeLoader;
        const label = id === 'all' ? t('common.all') : t('loaders.' + id);
        return (
          '<button type="button" class="filter-btn' + (active ? ' is-active' : '') +
          '" data-loader="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          esc(label) +
          '</button>'
        );
      })
      .join('');
  }

  function renderCard(generator, index) {
    const prefix = generator.i18n || 'generator.' + generator.id;
    const name = t(prefix + '.name');
    const href = AM.data.pageUrl('mcreator-generator.html', { id: generator.id });
    const coverPath = generator.cover || ('assets/img/generators/' + generator.id + '/cover.webp');
    const loaderLabel = t('loaders.' + generator.loader);
    const versions = (generator.mcVersions || []).join(', ');

    return (
      '<a class="gen-card reveal" href="' + esc(href) + '" style="animation-delay:' +
      Math.min(index, 5) * 70 + 'ms">' +
        '<div class="card-media gen-card-media">' +
          '<img src="' + esc(AM.data.assetUrl(coverPath)) + '" alt="' +
          esc(t('common.coverAlt', { name })) + '" width="1200" height="750" loading="lazy" decoding="async">' +
        '</div>' +
        '<div class="gen-card-body">' +
          '<div class="chip-row"><span class="chip chip--soft">' + esc(loaderLabel) + '</span></div>' +
          '<h2 class="gen-card-title">' + esc(name) + '</h2>' +
          '<p class="gen-card-meta">' + esc(t('generators.card.targets', { versions })) + '</p>' +
          '<span class="gen-card-link">' + esc(t('common.viewDetails')) + '</span>' +
        '</div>' +
      '</a>'
    );
  }

  async function render() {
    const seq = ++renderSeq;
    AM.i18n.applyMeta('generators');
    renderFilters();
    try {
      const data = await AM.data.getGenerators();
      if (seq !== renderSeq) return;
      const all = AM.data.sortedGenerators(data);
      const visible = all.filter(
        (generator) => activeLoader === 'all' || generator.loader === activeLoader
      );
      countEl.textContent = t('generators.count', { count: visible.length });

      if (!visible.length) {
        gridEl.innerHTML =
          '<div class="state-block reveal">' +
            '<h2 class="state-title">' + esc(t('common.noResultsTitle')) + '</h2>' +
            '<p class="state-desc">' + esc(t('common.noResultsDesc')) + '</p>' +
            '<button type="button" class="btn btn--primary" data-clear-filters>' +
              esc(t('common.clearFilters')) +
            '</button>' +
          '</div>';
      } else {
        gridEl.innerHTML = visible.map(renderCard).join('');
      }
      observeReveal(gridEl);
    } catch (err) {
      if (seq !== renderSeq) return;
      console.error('[generators] render failed', err);
      countEl.textContent = '';
      gridEl.innerHTML =
        '<div class="state-block state-block--error reveal" role="alert">' +
          '<p>' + esc(t('errors.dataLoad')) + '</p>' +
        '</div>';
      observeReveal(gridEl);
    }
  }

  filtersEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-loader]');
    if (!button) return;
    activeLoader = normalizeLoader(button.getAttribute('data-loader'));
    AM.ui.updateQuery({ loader: activeLoader === 'all' ? null : activeLoader });
    render();
  });

  gridEl.addEventListener('click', (event) => {
    if (!event.target.closest('[data-clear-filters]')) return;
    activeLoader = 'all';
    AM.ui.updateQuery({ loader: null });
    render();
  });

  AM.ui.boot({ activeNav: 'generators', init: render });
})();
