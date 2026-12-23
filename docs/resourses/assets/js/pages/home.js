(function () {
  'use strict';

  const { esc, t, observeReveal } = AM.ui;
  const root = document.getElementById('showcase-root');
  let renderSeq = 0;

  function resolveSlots(showcase, mods, generators) {
    const pools = {
      mod: AM.data.sortedMods(mods).map((work) => ({ kind: 'mod', work })),
      generator: AM.data.sortedGenerators(generators).map((work) => ({ kind: 'generator', work }))
    };
    const items = ((showcase && showcase.items) || []).slice(0, 2);
    const slots = [null, null];
    const used = new Set();

    items.forEach((item, index) => {
      if (!item || (item.kind !== 'mod' && item.kind !== 'generator')) return;
      const hit = pools[item.kind].find((entry) => entry.work.id === item.workId);
      if (!hit) return;
      used.add(item.kind + ':' + hit.work.id);
      slots[index] = { item, kind: item.kind, work: hit.work, fallback: false };
    });

    const candidates = pools.mod
      .filter((entry) => entry.work.featured)
      .concat(pools.generator.filter((entry) => entry.work.featured));

    for (let index = 0; index < 2; index += 1) {
      if (slots[index]) continue;
      const candidate = candidates.find((entry) => !used.has(entry.kind + ':' + entry.work.id));
      if (!candidate) continue;
      used.add(candidate.kind + ':' + candidate.work.id);
      slots[index] = {
        item: {
          id: '',
          kind: candidate.kind,
          workId: candidate.work.id,
          event: 'featured',
          version: '',
          tone: index === 0 ? 'light' : 'dark',
          image: '',
          i18n: ''
        },
        kind: candidate.kind,
        work: candidate.work,
        fallback: true
      };
    }
    return slots.filter(Boolean);
  }

  function renderChips(slot) {
    const { kind, work } = slot;
    if (kind === 'mod') {
      return (work.loaders || [])
        .map((loader) => '<span class="meta-chip">' + esc(t('loaders.' + loader)) + '</span>')
        .join('');
    }
    const loaderChip =
      '<span class="meta-chip">' + esc(t('loaders.' + work.loader)) + '</span>';
    const versionChips = (work.mcVersions || [])
      .map((version) => '<span class="meta-chip">' + esc(t('common.minecraftVersion', { version })) + '</span>')
      .join('');
    return loaderChip + versionChips;
  }

  function renderSlot(slot, index) {
    const { item, kind, work } = slot;
    const prefix = item.i18n || (item.id ? 'showcase.' + item.id : '');
    const override = (field, fallback) => {
      if (prefix && AM.i18n.has(prefix + '.' + field)) return t(prefix + '.' + field);
      return fallback;
    };

    const workPrefix = work.i18n || (kind === 'mod' ? 'mod.' + work.id : 'generator.' + work.id);
    const eyebrow = override('eyebrow', t('showcase.kind.' + kind));
    const title = override('title', t(workPrefix + '.name'));
    const description = override('desc', t(workPrefix + '.tagline'));
    const ctaLabel = override(
      'cta',
      t(kind === 'mod' ? 'home.showcase.moreMod' : 'home.showcase.viewGenerator')
    );
    const imageAlt = override('imageAlt', t('common.coverAlt', { name: title }));

    const eventName = ['featured', 'new', 'update'].indexOf(item.event) !== -1 ? item.event : 'featured';
    let badgeText;
    if (eventName === 'update') {
      badgeText = item.version
        ? t('showcase.event.updateWithVersion', { version: item.version })
        : t('showcase.event.update');
    } else {
      badgeText = t('showcase.event.' + eventName);
    }

    const tone = item.tone === 'dark' ? 'dark' : 'light';
    const imagePath =
      item.image ||
      (kind === 'mod'
        ? work.media && work.media.cover
        : work.cover) ||
      '';
    const imageUrl = AM.data.assetUrl(imagePath);

    const primaryHref =
      kind === 'mod'
        ? AM.data.pageUrl('mod.html', { id: work.id })
        : AM.data.pageUrl('mcreator-generator.html', { id: work.id });
    const secondaryHref =
      kind === 'mod'
        ? AM.data.pageUrl('mods.html')
        : AM.data.pageUrl('mcreator-generators.html');
    const secondaryLabel =
      kind === 'mod' ? t('home.showcase.allMods') : t('home.showcase.allGenerators');

    return (
      '<section class="showcase showcase--' + tone + ' reveal" id="showcase-' + (index + 1) +
      '" aria-labelledby="showcase-title-' + (index + 1) + '">' +
        '<div class="container showcase-inner">' +
          '<span class="event-badge event-badge--' + eventName + '">' + esc(badgeText) + '</span>' +
          '<p class="showcase-kind eyebrow">' + esc(eyebrow) + '</p>' +
          '<h2 class="showcase-title" id="showcase-title-' + (index + 1) + '">' + esc(title) + '</h2>' +
          '<div class="showcase-meta">' + renderChips(slot) + '</div>' +
          '<p class="showcase-desc">' + esc(description) + '</p>' +
          '<div class="showcase-actions">' +
            '<a class="btn btn--primary btn--large" href="' + esc(primaryHref) + '">' + esc(ctaLabel) + '</a>' +
            '<a class="btn btn--text" href="' + esc(secondaryHref) + '">' + esc(secondaryLabel) + '</a>' +
          '</div>' +
          '<figure class="showcase-figure">' +
            '<img src="' + esc(imageUrl) + '" alt="' + esc(imageAlt) + '" width="1600" height="900" ' +
            'loading="' + (index === 0 ? 'eager' : 'lazy') + '" decoding="async">' +
          '</figure>' +
        '</div>' +
      '</section>'
    );
  }

  function showError() {
    root.innerHTML =
      '<section class="showcase showcase--light">' +
        '<div class="container">' +
          '<div class="state-block state-block--error" role="alert">' +
            '<p>' + esc(t('errors.dataLoad')) + '</p>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  async function render() {
    const seq = ++renderSeq;
    AM.i18n.applyMeta('home');
    try {
      const [showcase, mods, generators] = await Promise.all([
        AM.data.getShowcase(),
        AM.data.getMods(),
        AM.data.getGenerators()
      ]);
      if (seq !== renderSeq) return;
      const slots = resolveSlots(showcase, mods, generators);
      root.innerHTML = slots.map(renderSlot).join('');
      observeReveal(root);
    } catch (err) {
      if (seq !== renderSeq) return;
      console.error('[home] render failed', err);
      showError();
    }
  }

  root.innerHTML =
    '<div class="showcase-skeleton showcase-skeleton--light" aria-hidden="true"></div>' +
    '<div class="showcase-skeleton showcase-skeleton--dark" aria-hidden="true"></div>';

  AM.ui.boot({ activeNav: 'home', init: render });
})();
