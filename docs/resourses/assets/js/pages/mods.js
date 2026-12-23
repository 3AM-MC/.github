(function () {
  'use strict';

  const { esc, t, observeReveal, formatNumber, formatDate } = AM.ui;
  const filtersEl = document.getElementById('mods-filters');
  const countEl = document.getElementById('mods-count');
  const gridEl = document.getElementById('mods-grid');
  const noteEl = document.getElementById('mods-note');
  const LOADERS = ['fabric', 'forge', 'neoforge', 'quilt'];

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

  function renderCard(mod, index) {
    const prefix = mod.i18n || 'mod.' + mod.id;
    const name = t(prefix + '.name');
    const tagline = t(prefix + '.tagline');
    const href = AM.data.pageUrl('mod.html', { id: mod.id });
    const coverPath = (mod.media && mod.media.cover) || ('assets/img/mods/' + mod.id + '/cover.webp');
    const loaderChips = (mod.loaders || [])
      .map((loader) => '<span class="chip chip--soft">' + esc(t('loaders.' + loader)) + '</span>')
      .join('');
    const downloads =
      mod.stats && mod.stats.downloads != null
        ? '<p class="mod-card-stats">' +
          esc(t('common.downloads', { count: formatNumber(mod.stats.downloads) })) +
          '</p>'
        : '';

    return (
      '<article class="mod-card reveal" style="animation-delay:' + Math.min(index, 5) * 70 + 'ms">' +
        '<div class="card-media">' +
          '<img src="' + esc(AM.data.assetUrl(coverPath)) + '" alt="' +
          esc(t('common.coverAlt', { name })) + '" width="1200" height="750" loading="lazy" decoding="async">' +
        '</div>' +
        '<div class="mod-card-body">' +
          '<div class="chip-row">' + loaderChips + '</div>' +
          '<h2 class="mod-card-title">' + esc(name) + '</h2>' +
          '<p class="mod-card-tagline">' + esc(tagline) + '</p>' +
          '<div class="mod-card-foot">' +
            downloads +
            '<a class="btn btn--text" href="' + esc(href) + '">' + esc(t('common.learnMore')) + '</a>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  async function render() {
    const seq = ++renderSeq;
    AM.i18n.applyMeta('mods');
    renderFilters();
    try {
      const data = await AM.data.getMods();
      if (seq !== renderSeq) return;
      const all = AM.data.sortedMods(data);
      const visible = all.filter(
        (mod) => activeLoader === 'all' || (mod.loaders || []).indexOf(activeLoader) !== -1
      );
      countEl.textContent = t('mods.count', { count: visible.length });
      noteEl.textContent = data.updatedAt
        ? t('mods.snapshotNote', { date: formatDate(data.updatedAt) })
        : '';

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
      console.error('[mods] render failed', err);
      countEl.textContent = '';
      noteEl.textContent = '';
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

  AM.ui.boot({ activeNav: 'mods', init: render });
})();
