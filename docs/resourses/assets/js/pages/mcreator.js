(function () {
  'use strict';

  const { esc, t, observeReveal } = AM.ui;
  const root = document.getElementById('mcreator-root');
  let renderSeq = 0;

  function emptyArt() {
    return (
      '<div class="empty-art" role="img" aria-label="' + esc(t('mcreator.empty.artAlt')) + '">' +
        '<svg viewBox="0 0 220 160" width="220" height="160" aria-hidden="true" focusable="false">' +
          '<rect x="22" y="28" width="176" height="108" rx="18" fill="#EEF3FA"/>' +
          '<rect x="34" y="40" width="152" height="84" rx="10" fill="none" stroke="#C9D3E2" stroke-width="2" stroke-dasharray="6 6"/>' +
          '<rect x="58" y="60" width="34" height="34" rx="5" fill="#1B2A41"/>' +
          '<rect x="96" y="60" width="34" height="34" rx="5" fill="#E8A33D"/>' +
          '<rect x="134" y="60" width="34" height="34" rx="5" fill="#1B2A41" fill-opacity="0.16"/>' +
          '<rect x="58" y="102" width="72" height="8" rx="4" fill="#1B2A41" fill-opacity="0.18"/>' +
          '<rect x="58" y="116" width="48" height="8" rx="4" fill="#1B2A41" fill-opacity="0.1"/>' +
          '<circle cx="38" cy="44" r="4" fill="#E8A33D"/>' +
          '<circle cx="186" cy="44" r="4" fill="#1B2A41" fill-opacity="0.28"/>' +
        '</svg>' +
      '</div>'
    );
  }

  function renderEmpty() {
    root.innerHTML =
      '<div class="empty-state reveal">' +
        emptyArt() +
        '<h2 class="empty-title">' + esc(t('mcreator.empty.title')) + '</h2>' +
        '<p class="empty-desc">' + esc(t('mcreator.empty.desc')) + '</p>' +
        '<a class="btn btn--primary btn--large" href="' +
          esc(AM.data.pageUrl('mcreator-generators.html')) + '">' +
          esc(t('mcreator.empty.cta')) +
        '</a>' +
      '</div>';
    observeReveal(root);
  }

  function renderItems(items) {
    const cards = items
      .map((item, index) => {
        const prefix = item.i18n || ('mcreator.' + item.id);
        const name = AM.i18n.has(prefix + '.name') ? t(prefix + '.name') : item.id;
        const tagline = AM.i18n.has(prefix + '.tagline') ? t(prefix + '.tagline') : '';
        const cover = item.cover || item.image || '';
        const href = item.href || item.link || '';
        const media = cover
          ? '<div class="card-media"><img src="' + esc(AM.data.assetUrl(cover)) + '" alt="' +
            esc(t('common.coverAlt', { name })) + '" width="1200" height="750" loading="lazy" decoding="async"></div>'
          : '';
        const body =
          '<div class="gen-card-body">' +
            '<h2 class="gen-card-title">' + esc(name) + '</h2>' +
            (tagline ? '<p class="gen-card-meta">' + esc(tagline) + '</p>' : '') +
          '</div>';
        const inner = media + body;
        return href
          ? '<a class="gen-card reveal" href="' + esc(href) + '" style="animation-delay:' +
            Math.min(index, 5) * 70 + 'ms">' + inner + '</a>'
          : '<article class="gen-card reveal" style="animation-delay:' +
            Math.min(index, 5) * 70 + 'ms">' + inner + '</article>';
      })
      .join('');

    root.innerHTML =
      '<p class="result-count">' + esc(t('mcreator.count', { count: items.length })) + '</p>' +
      '<div class="card-grid gen-grid">' + cards + '</div>';
    observeReveal(root);
  }

  function showError() {
    root.innerHTML =
      '<div class="state-block state-block--error reveal" role="alert">' +
        '<p>' + esc(t('errors.dataLoad')) + '</p>' +
      '</div>';
    observeReveal(root);
  }

  async function render() {
    const seq = ++renderSeq;
    AM.i18n.applyMeta('mcreator');
    try {
      const data = await AM.data.getMcreatorProjects();
      if (seq !== renderSeq) return;
      const items = Array.isArray(data.items) ? data.items : [];
      if (!items.length) renderEmpty();
      else renderItems(items);
    } catch (err) {
      if (seq !== renderSeq) return;
      console.error('[mcreator] render failed', err);
      showError();
    }
  }

  AM.ui.boot({ activeNav: 'mcreator', init: render });
})();
