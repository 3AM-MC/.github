(function () {
  'use strict';

  const AM = (window.AM = window.AM || {});
  const i18n = AM.i18n;
  const t = (key, vars) => i18n.t(key, vars);
  let revealObserver = null;

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '';
    try {
      return new Intl.NumberFormat(i18n.getLocale(), { maximumFractionDigits: 0 }).format(number);
    } catch (err) {
      return String(number);
    }
  }

  function formatDate(value, options) {
    if (!value) return '';
    const raw = String(value);
    const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + 'T00:00:00' : raw);
    if (Number.isNaN(date.getTime())) return raw;
    try {
      return new Intl.DateTimeFormat(
        i18n.getLocale(),
        options || { year: 'numeric', month: 'short', day: 'numeric' }
      ).format(date);
    } catch (err) {
      return raw;
    }
  }

  function readQuery(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function updateQuery(patch) {
    const url = new URL(window.location.href);
    Object.keys(patch || {}).forEach((key) => {
      const value = patch[key];
      if (value === undefined || value === null || value === '') url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    });
    try {
      window.history.replaceState(null, '', url.href);
    } catch (err) {
      /* file:// pages may reject history updates; filtering still works */
    }
  }

  function revealAll() {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }

  function observeReveal(scope) {
    const root = scope || document;
    if (!root.querySelectorAll) return;
    const nodes = root.querySelectorAll('.reveal:not(.is-visible)');
    if (!nodes.length) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
      );
    }
    nodes.forEach((node) => revealObserver.observe(node));
  }

  function notFoundView() {
    return (
      '<section class="not-found">' +
      '<div class="container">' +
      '<p class="eyebrow">404</p>' +
      '<h1 class="not-found-title">' + esc(t('errors.notFoundTitle')) + '</h1>' +
      '<p class="not-found-desc">' + esc(t('errors.notFoundDesc')) + '</p>' +
      '<a class="btn btn--primary" href="' + esc(AM.data.homeUrl()) + '">' + esc(t('errors.backHome')) + '</a>' +
      '</div>' +
      '</section>'
    );
  }

  function setActiveNav(activeNav) {
    document.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.getAttribute('data-nav') === activeNav) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function applyMediaFallback(img) {
    if (!img || img.dataset.fallbackApplied === '1') return;
    const holder = img.closest('.card-media, .showcase-figure, .detail-media');
    if (!holder) return;
    img.dataset.fallbackApplied = '1';
    img.classList.add('is-missing');
    holder.classList.add('media-missing');
    const label = img.getAttribute('alt') || '';
    holder.setAttribute('data-fallback', label);
    if (label) {
      holder.setAttribute('role', 'img');
      holder.setAttribute('aria-label', label);
    }
  }

  function scanBrokenMedia() {
    document.querySelectorAll('img').forEach((img) => {
      if (img.complete && img.naturalWidth === 0) applyMediaFallback(img);
    });
  }

  let mediaFallbackBound = false;
  function watchBrokenMedia() {
    if (!mediaFallbackBound) {
      mediaFallbackBound = true;
      document.addEventListener(
        'error',
        (event) => {
          const target = event.target;
          if (target && target.tagName === 'IMG') applyMediaFallback(target);
        },
        true
      );
    }
    scanBrokenMedia();
  }

  const heroSources = {
    home: () => AM.data.getSite(),
    mods: () => AM.data.getMods(),
    mcreator: () => AM.data.getMcreatorProjects(),
    generators: () => AM.data.getGenerators()
  };

  function setHeroBackground(hero, path) {
    if (!hero) return Promise.resolve(false);
    hero.classList.remove('has-hero-image');
    hero.style.removeProperty('--hero-image');
    if (!path || typeof path !== 'string') return Promise.resolve(false);
    const url = AM.data.assetUrl(path);
    if (!url) return Promise.resolve(false);
    return new Promise((resolve) => {
      const probe = new Image();
      probe.onload = () => {
        if (!probe.naturalWidth) {
          resolve(false);
          return;
        }
        hero.style.setProperty('--hero-image', 'url("' + url.replace(/["\\]/g, '\\$&') + '")');
        hero.classList.add('has-hero-image');
        resolve(true);
      };
      probe.onerror = () => resolve(false);
      probe.src = url;
    });
  }

  function initHeroBackgrounds() {
    const heroes = document.querySelectorAll('[data-hero]');
    Array.prototype.forEach.call(heroes, (hero) => {
      const source = heroSources[hero.getAttribute('data-hero')];
      if (!source) return;
      source()
        .then((data) => setHeroBackground(hero, data && data.heroImage))
        .catch((err) => {
          console.info('[hero] Background data unavailable; keeping the dark gradient.', err);
        });
    });
  }

  function initHeader() {
    const header = document.querySelector('[data-header]');
    if (!header) return null;
    const toggle = header.querySelector('[data-nav-toggle]');

    function onScroll() {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    function updateToggleLabel() {
      if (!toggle) return;
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-label', t(expanded ? 'nav.closeMenu' : 'nav.openMenu'));
    }

    function closeMenu() {
      if (!header.classList.contains('is-open')) return;
      header.classList.remove('is-open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('nav-open');
      updateToggleLabel();
    }

    function openMenu() {
      header.classList.add('is-open');
      if (toggle) toggle.setAttribute('aria-expanded', 'true');
      document.body.classList.add('nav-open');
      updateToggleLabel();
    }

    if (toggle) {
      toggle.addEventListener('click', () => {
        if (header.classList.contains('is-open')) closeMenu();
        else openMenu();
      });
    }
    header.querySelectorAll('.nav-panel a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && header.classList.contains('is-open')) {
        closeMenu();
        if (toggle) toggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 833) closeMenu();
    });
    updateToggleLabel();
    return { updateToggleLabel };
  }

  async function boot(options) {
    const opts = options || {};
    await i18n.init();
    watchBrokenMedia();
    setActiveNav(opts.activeNav || '');
    const header = initHeader();
    initHeroBackgrounds();
    const run = async () => {
      if (typeof opts.init === 'function') {
        await opts.init();
      }
      scanBrokenMedia();
    };
    await run();
    i18n.onChange(async () => {
      if (header) header.updateToggleLabel();
      await run();
    });
  }

  AM.ui = {
    esc,
    t,
    formatNumber,
    formatDate,
    readQuery,
    updateQuery,
    observeReveal,
    revealAll,
    notFoundView,
    setActiveNav,
    setHeroBackground,
    boot
  };
})();
