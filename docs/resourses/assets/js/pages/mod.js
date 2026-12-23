(function () {
  'use strict';

  const { esc, t, observeReveal, formatNumber, formatDate } = AM.ui;
  const root = document.getElementById('mod-root');
  let renderSeq = 0;

  function pagerHtml(mods, current) {
    const index = mods.findIndex((item) => item.id === current.id);
    const prev = index > 0 ? mods[index - 1] : null;
    const next = index < mods.length - 1 ? mods[index + 1] : null;
    if (!prev && !next) return '';

    const previous = prev
      ? '<a class="pager-link pager-link--prev" href="' +
        esc(AM.data.pageUrl('mod.html', { id: prev.id })) + '">' +
          '<span class="pager-label">' + esc(t('mod.detail.prev')) + '</span>' +
          '<span class="pager-title">← ' + esc(t((prev.i18n || 'mod.' + prev.id) + '.name')) + '</span>' +
        '</a>'
      : '<span class="pager-spacer" aria-hidden="true"></span>';
    const following = next
      ? '<a class="pager-link pager-link--next" href="' +
        esc(AM.data.pageUrl('mod.html', { id: next.id })) + '">' +
          '<span class="pager-label">' + esc(t('mod.detail.next')) + '</span>' +
          '<span class="pager-title">' + esc(t((next.i18n || 'mod.' + next.id) + '.name')) + ' →</span>' +
        '</a>'
      : '<span class="pager-spacer" aria-hidden="true"></span>';

    return '<nav class="pager" aria-label="' + esc(t('common.pagerLabel')) + '">' +
      previous + following + '</nav>';
  }

  function showError() {
    root.innerHTML =
      '<section class="not-found" role="alert"><div class="container">' +
        '<p class="not-found-desc">' + esc(t('errors.dataLoad')) + '</p>' +
      '</div></section>';
  }

  function buildDetail(mod, mods, data) {
    const prefix = mod.i18n || 'mod.' + mod.id;
    const name = t(prefix + '.name');
    const tagline = t(prefix + '.tagline');
    AM.i18n.applyMeta('mod', name + ' · 3AM', tagline);

    const loaderChips = (mod.loaders || [])
      .map((loader) => '<span class="chip chip--on-dark">' + esc(t('loaders.' + loader)) + '</span>')
      .join('');
    const tableLoaderChips = (mod.loaders || [])
      .map((loader) => '<span class="chip chip--soft">' + esc(t('loaders.' + loader)) + '</span>')
      .join('');
    const versions = mod.gameVersions || [];
    const versionChips = versions.length
      ? versions.map((version) => '<span class="chip chip--version">' + esc(version) + '</span>').join('')
      : '<span class="chip chip--version">—</span>';
    const envLabel =
      mod.environment === 'both'
        ? t('mod.detail.envBoth')
        : (mod.environment || '—');

    const actions = [];
    if (mod.links && mod.links.modrinth) {
      actions.push(
        '<a class="btn btn--primary btn--large" href="' + esc(mod.links.modrinth) +
        '" target="_blank" rel="noopener noreferrer">' + esc(t('common.viaModrinth')) + '</a>'
      );
    }
    if (mod.links && mod.links.github) {
      actions.push(
        '<a class="btn btn--outline-light btn--large" href="' + esc(mod.links.github) +
        '" target="_blank" rel="noopener noreferrer">' + esc(t('common.viaGithub')) + '</a>'
      );
    }

    const paragraphs = [1, 2, 3]
      .map((n) => prefix + '.p' + n)
      .filter((key) => AM.i18n.has(key))
      .map((key) => t(key));
    const highlights = [1, 2, 3]
      .map((n) => prefix + '.highlight' + n)
      .filter((key) => AM.i18n.has(key))
      .map((key) => t(key));

    const coverPath =
      (mod.media && mod.media.cover) || ('assets/img/mods/' + mod.id + '/cover.webp');
    const stats = mod.stats || {};

    const aboutBlock =
      '<div class="detail-block reveal">' +
        '<h2 class="detail-h2">' + esc(t('mod.detail.aboutTitle')) + '</h2>' +
        '<div class="prose">' + paragraphs.map((p) => '<p>' + esc(p) + '</p>').join('') + '</div>' +
      '</div>';

    const highlightsBlock = highlights.length
      ? '<div class="detail-block reveal">' +
          '<h2 class="detail-h2">' + esc(t('mod.detail.highlightsTitle')) + '</h2>' +
          '<ul class="highlight-list">' +
            highlights.map((item) => '<li class="highlight-card">' + esc(item) + '</li>').join('') +
          '</ul>' +
        '</div>'
      : '';

    const compatBlock =
      '<div class="detail-block reveal">' +
        '<h2 class="detail-h2">' + esc(t('mod.detail.compatTitle')) + '</h2>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr>' +
              '<th scope="col">' + esc(t('mod.detail.loaderCol')) + '</th>' +
              '<th scope="col">' + esc(t('mod.detail.versionCol')) + '</th>' +
              '<th scope="col">' + esc(t('mod.detail.environmentCol')) + '</th>' +
            '</tr></thead>' +
            '<tbody><tr>' +
              '<td><div class="chip-row">' + tableLoaderChips + '</div></td>' +
              '<td><div class="version-list">' + versionChips + '</div></td>' +
              '<td>' + esc(envLabel) + '</td>' +
            '</tr></tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    const snapshotDate = formatDate(data.updatedAt || stats.updated);
    const statsBlock =
      '<div class="detail-block reveal">' +
        '<h2 class="detail-h2">' + esc(t('mod.detail.statsTitle')) + '</h2>' +
        '<div class="stats-grid">' +
          '<div class="stat">' +
            '<span class="stat-value">' + esc(stats.downloads != null ? formatNumber(stats.downloads) : '—') + '</span>' +
            '<span class="stat-label">' + esc(t('mod.detail.downloads')) + '</span>' +
          '</div>' +
          '<div class="stat">' +
            '<span class="stat-value">' + esc(stats.followers != null ? formatNumber(stats.followers) : '—') + '</span>' +
            '<span class="stat-label">' + esc(t('mod.detail.followers')) + '</span>' +
          '</div>' +
          '<div class="stat">' +
            '<span class="stat-value stat-value--date">' + esc(formatDate(stats.updated) || '—') + '</span>' +
            '<span class="stat-label">' + esc(t('mod.detail.updatedAt')) + '</span>' +
          '</div>' +
        '</div>' +
        '<p class="snapshot-note">' +
          esc(t('mod.detail.snapshotNote', { date: snapshotDate || '—' })) +
        '</p>' +
      '</div>';

    root.innerHTML =
      '<article class="detail-article">' +
        '<section class="detail-hero">' +
          '<div class="container">' +
            '<a class="back-link" href="' + esc(AM.data.pageUrl('mods.html')) + '">' +
              esc(t('mod.detail.back')) +
            '</a>' +
            '<div class="chip-row chip-row--on-dark">' + loaderChips + '</div>' +
            '<h1 class="detail-title">' + esc(name) + '</h1>' +
            '<p class="detail-tagline">' + esc(tagline) + '</p>' +
            (actions.length ? '<div class="detail-actions">' + actions.join('') + '</div>' : '') +
          '</div>' +
        '</section>' +
        '<section class="detail-content">' +
          '<div class="container detail-wrap">' +
            '<figure class="detail-media reveal">' +
              '<img src="' + esc(AM.data.assetUrl(coverPath)) + '" alt="' +
              esc(t('common.coverAlt', { name })) + '" width="1600" height="900" loading="eager" decoding="async">' +
            '</figure>' +
            aboutBlock +
            highlightsBlock +
            compatBlock +
            statsBlock +
            pagerHtml(mods, mod) +
          '</div>' +
        '</section>' +
      '</article>';
    observeReveal(root);
  }

  async function render() {
    const seq = ++renderSeq;
    const id = AM.ui.readQuery('id');
    try {
      const data = await AM.data.getMods();
      if (seq !== renderSeq) return;
      const mods = AM.data.sortedMods(data);
      const mod = mods.find((item) => item.id === id);
      if (!mod) {
        AM.i18n.applyMeta('mod');
        root.innerHTML = AM.ui.notFoundView();
        return;
      }
      buildDetail(mod, mods, data);
    } catch (err) {
      if (seq !== renderSeq) return;
      console.error('[mod] render failed', err);
      AM.i18n.applyMeta('mod');
      showError();
    }
  }

  AM.ui.boot({ activeNav: 'mods', init: render });
})();
