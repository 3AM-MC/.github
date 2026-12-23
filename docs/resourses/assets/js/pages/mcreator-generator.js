(function () {
  'use strict';

  const { esc, t, observeReveal } = AM.ui;
  const root = document.getElementById('generator-root');
  let renderSeq = 0;

  function pagerHtml(generators, current) {
    const index = generators.findIndex((item) => item.id === current.id);
    const prev = index > 0 ? generators[index - 1] : null;
    const next = index < generators.length - 1 ? generators[index + 1] : null;
    if (!prev && !next) return '';

    const previous = prev
      ? '<a class="pager-link pager-link--prev" href="' +
        esc(AM.data.pageUrl('mcreator-generator.html', { id: prev.id })) + '">' +
          '<span class="pager-label">' + esc(t('generator.detail.prev')) + '</span>' +
          '<span class="pager-title">← ' + esc(t((prev.i18n || 'generator.' + prev.id) + '.name')) + '</span>' +
        '</a>'
      : '<span class="pager-spacer" aria-hidden="true"></span>';
    const following = next
      ? '<a class="pager-link pager-link--next" href="' +
        esc(AM.data.pageUrl('mcreator-generator.html', { id: next.id })) + '">' +
          '<span class="pager-label">' + esc(t('generator.detail.next')) + '</span>' +
          '<span class="pager-title">' + esc(t((next.i18n || 'generator.' + next.id) + '.name')) + ' →</span>' +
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

  function buildDetail(generator, generators) {
    const prefix = generator.i18n || 'generator.' + generator.id;
    const name = t(prefix + '.name');
    const tagline = t(prefix + '.tagline');
    AM.i18n.applyMeta('generator', name + ' · 3AM', tagline);

    const loaderLabel = t('loaders.' + generator.loader);
    const versions = generator.mcVersions || [];
    const versionsText = versions.length ? versions.join(', ') : '—';
    const mcreatorVersions = generator.mcreatorVersions || [];
    const mcreatorText = mcreatorVersions.length
      ? mcreatorVersions.join(', ')
      : t('common.toBeVerified');
    const vars = { loader: loaderLabel, versions: versionsText };

    const heroChips =
      '<span class="chip chip--on-dark">' + esc(loaderLabel) + '</span>' +
      versions.map((version) => '<span class="chip chip--on-dark">' + esc(version) + '</span>').join('');

    const actions = generator.repo
      ? '<div class="detail-actions">' +
          '<a class="btn btn--primary btn--large" href="' + esc(generator.repo) +
          '" target="_blank" rel="noopener noreferrer">' + esc(t('common.viaGithub')) + '</a>' +
        '</div>'
      : '';

    const coverPath = generator.cover || ('assets/img/generators/' + generator.id + '/cover.webp');

    const capabilities = [
      t('generator.detail.capability1', vars),
      t('generator.detail.capability2', vars),
      t('generator.detail.capability3', vars)
    ];
    const steps = [
      t('generator.detail.installStep1', vars),
      t('generator.detail.installStep2', vars),
      t('generator.detail.installStep3', vars)
    ];

    const repoCell = generator.repo
      ? '<a class="text-link" href="' + esc(generator.repo) +
        '" target="_blank" rel="noopener noreferrer">' + esc(t('generator.detail.repoLink')) + '</a>'
      : esc(t('common.toBeVerified'));

    root.innerHTML =
      '<article class="detail-article">' +
        '<section class="detail-hero">' +
          '<div class="container">' +
            '<a class="back-link" href="' + esc(AM.data.pageUrl('mcreator-generators.html')) + '">' +
              esc(t('generator.detail.back')) +
            '</a>' +
            '<div class="chip-row chip-row--on-dark">' + heroChips + '</div>' +
            '<h1 class="detail-title">' + esc(name) + '</h1>' +
            '<p class="detail-tagline">' + esc(tagline) + '</p>' +
            actions +
          '</div>' +
        '</section>' +
        '<section class="detail-content">' +
          '<div class="container detail-wrap">' +
            '<figure class="detail-media reveal">' +
              '<img src="' + esc(AM.data.assetUrl(coverPath)) + '" alt="' +
              esc(t('common.coverAlt', { name })) + '" width="1600" height="900" loading="eager" decoding="async">' +
            '</figure>' +

            '<div class="detail-block reveal">' +
              '<h2 class="detail-h2">' + esc(t('generator.detail.aboutTitle')) + '</h2>' +
              '<div class="prose">' +
                '<p>' + esc(t('generator.detail.aboutP1', vars)) + '</p>' +
                '<p>' + esc(t('generator.detail.aboutP2')) + '</p>' +
              '</div>' +
            '</div>' +

            '<div class="detail-block reveal">' +
              '<h2 class="detail-h2">' + esc(t('generator.detail.capabilitiesTitle')) + '</h2>' +
              '<ol class="feature-list">' +
                capabilities.map((item, index) =>
                  '<li class="feature-item"><span class="feature-index">0' + (index + 1) + '</span>' +
                  '<span>' + esc(item) + '</span></li>'
                ).join('') +
              '</ol>' +
            '</div>' +

            '<div class="detail-block reveal">' +
              '<h2 class="detail-h2">' + esc(t('generator.detail.installTitle')) + '</h2>' +
              '<ol class="step-list">' +
                steps.map((item, index) =>
                  '<li class="step-item"><span class="step-index">' + (index + 1) + '</span>' +
                  '<span>' + esc(item) + '</span></li>'
                ).join('') +
              '</ol>' +
            '</div>' +

            '<div class="detail-block reveal">' +
              '<h2 class="detail-h2">' + esc(t('generator.detail.compatTitle')) + '</h2>' +
              '<div class="table-wrap">' +
                '<table class="data-table data-table--keys"><tbody>' +
                  '<tr><th scope="row">' + esc(t('generator.detail.loader')) + '</th>' +
                    '<td><span class="chip chip--soft">' + esc(loaderLabel) + '</span></td></tr>' +
                  '<tr><th scope="row">' + esc(t('generator.detail.minecraft')) + '</th>' +
                    '<td>' + esc(versionsText) + '</td></tr>' +
                  '<tr><th scope="row">' + esc(t('generator.detail.mcreator')) + '</th>' +
                    '<td>' + esc(mcreatorText) + '</td></tr>' +
                  '<tr><th scope="row">' + esc(t('generator.detail.repo')) + '</th>' +
                    '<td>' + repoCell + '</td></tr>' +
                '</tbody></table>' +
              '</div>' +
            '</div>' +

            pagerHtml(generators, generator) +
          '</div>' +
        '</section>' +
      '</article>';
    observeReveal(root);
  }

  async function render() {
    const seq = ++renderSeq;
    const id = AM.ui.readQuery('id');
    try {
      const data = await AM.data.getGenerators();
      if (seq !== renderSeq) return;
      const generators = AM.data.sortedGenerators(data);
      const generator = generators.find((item) => item.id === id);
      if (!generator) {
        AM.i18n.applyMeta('generator');
        root.innerHTML = AM.ui.notFoundView();
        return;
      }
      buildDetail(generator, generators);
    } catch (err) {
      if (seq !== renderSeq) return;
      console.error('[generator] render failed', err);
      AM.i18n.applyMeta('generator');
      showError();
    }
  }

  AM.ui.boot({ activeNav: 'generators', init: render });
})();
