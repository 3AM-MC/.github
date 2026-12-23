(function () {
  'use strict';

  const AM = (window.AM = window.AM || {});
  const scriptEl = document.currentScript;
  const RES_ROOT = new URL('../../', scriptEl.src).href;
  const LS_KEY = '3am.lang';

  let supported = ['en-US', 'zh-CN'];
  let defaultLocale = 'en-US';
  let fallbackLocale = 'en-US';
  let current = 'en-US';
  let messages = Object.create(null);
  let fallbackMessages = Object.create(null);
  const cache = new Map();
  const listeners = [];
  const warned = new Set();
  let initPromise = null;
  let localeSeq = 0;

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function matchLocale(value) {
    if (!value || typeof value !== 'string') return null;
    const wanted = value.trim().toLowerCase().replace('_', '-');
    if (!wanted) return null;
    const exact = supported.find((locale) => locale.toLowerCase() === wanted);
    if (exact) return exact;
    const base = wanted.split('-')[0];
    if (base === 'zh') {
      return supported.find((locale) => locale.toLowerCase() === 'zh-cn') || null;
    }
    if (base === 'en') {
      return supported.find((locale) => locale.toLowerCase() === 'en-us') || null;
    }
    return null;
  }

  function bundled() {
    const bundle = window.AM_BUNDLE;
    return bundle && typeof bundle === 'object' ? bundle : null;
  }

  function bundledMessages(locale) {
    const bundle = bundled();
    if (!bundle || !bundle.languages) return null;
    const value = bundle.languages[locale];
    return value && typeof value === 'object' ? value : null;
  }

  function bundledSite() {
    const bundle = bundled();
    if (!bundle || !bundle.data) return null;
    const value = bundle.data['site.json'];
    return value && typeof value === 'object' ? value : null;
  }

  function isFileProtocol() {
    return window.location.protocol === 'file:';
  }

  async function fetchJSON(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
    return res.json();
  }

  function loadLocaleFile(locale) {
    if (!cache.has(locale)) {
      const url = RES_ROOT + 'assets/lang/' + encodeURIComponent(locale) + '.json';
      const offline = bundledMessages(locale);
      const job = isFileProtocol() && offline
        ? Promise.resolve(offline)
        : fetchJSON(url).catch((err) => {
            if (offline) {
              console.info('[i18n] Using bundled language file for', locale);
              return offline;
            }
            throw err;
          });
      cache.set(locale, job);
    }
    return cache.get(locale);
  }

  function applySiteConfig(site) {
    if (!site || typeof site !== 'object') return;
    if (Array.isArray(site.languages) && site.languages.length) {
      supported = site.languages.filter((item) => typeof item === 'string' && item);
    }
    if (!supported.length) supported = ['en-US'];
    const requestedFallback = String(site.fallbackLanguage || 'en-US').toLowerCase();
    fallbackLocale =
      supported.find((locale) => locale.toLowerCase() === requestedFallback) ||
      supported[0];
    const requestedDefault = String(site.defaultLanguage || fallbackLocale).toLowerCase();
    defaultLocale =
      supported.find((locale) => locale.toLowerCase() === requestedDefault) ||
      fallbackLocale;
  }

  function detectLocale() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = matchLocale(params.get('lang'));
    if (fromQuery) return fromQuery;

    try {
      const stored = matchLocale(window.localStorage.getItem(LS_KEY));
      if (stored) return stored;
    } catch (err) {
      /* storage can be unavailable in private or file contexts */
    }

    const candidates = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language];
    for (const candidate of candidates) {
      const hit = matchLocale(candidate);
      if (hit) return hit;
    }
    return defaultLocale;
  }

  function lookup(key) {
    let text = messages[key];
    if (text === undefined) text = fallbackMessages[key];
    return text;
  }

  function t(key, vars) {
    let text = lookup(key);
    if (text === undefined) {
      if (!warned.has(key)) {
        warned.add(key);
        console.warn('[i18n] Missing key:', key);
      }
      return key;
    }
    if (vars) {
      text = String(text).replace(/\{(\w+)\}/g, (whole, name) =>
        vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : whole
      );
    }
    return String(text);
  }

  function has(key) {
    return lookup(key) !== undefined;
  }

  function languageLabel(locale) {
    const translated = lookup('lang.' + locale);
    if (translated !== undefined) return String(translated);
    try {
      if (typeof Intl !== 'undefined' && Intl.DisplayNames) {
        const display = new Intl.DisplayNames([current], { type: 'language' });
        const name = display.of(locale);
        if (name) return name;
      }
    } catch (err) {
      /* fall through to the locale code */
    }
    return locale;
  }

  function renderSwitches() {
    document.querySelectorAll('[data-lang-switch]').forEach((container) => {
      let select = container.querySelector('select[data-lang-select]');
      if (!select) {
        select = document.createElement('select');
        select.className = 'lang-switch__select';
        select.setAttribute('data-lang-select', '');
        container.appendChild(select);

        if (container.dataset.bound !== '1') {
          container.dataset.bound = '1';
          container.addEventListener('change', (event) => {
            const target = event.target.closest('[data-lang-select]');
            if (!target) return;
            const requested = target.value;
            setLocale(requested).then((actual) => {
              if (target.value !== actual) target.value = actual;
            });
          });
        }
      }

      select.setAttribute('aria-label', t('lang.label'));
      const options = supported.map((locale) => {
        const option = document.createElement('option');
        option.value = locale;
        option.textContent = languageLabel(locale);
        return option;
      });
      select.replaceChildren.apply(select, options);
      select.value = current;
    });
  }

  function apply() {
    document.documentElement.lang = current;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const text = lookup(el.getAttribute('data-i18n'));
      if (text !== undefined) el.textContent = text;
    });
    document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      const spec = el.getAttribute('data-i18n-attr') || '';
      spec.split(',').forEach((pair) => {
        const idx = pair.indexOf(':');
        if (idx < 1) return;
        const attr = pair.slice(0, idx).trim();
        const key = pair.slice(idx + 1).trim();
        const text = lookup(key);
        if (text !== undefined) el.setAttribute(attr, text);
      });
    });
    renderSwitches();
  }

  function applyMeta(metaKey, titleOverride, descriptionOverride) {
    const title = titleOverride || lookup('meta.' + metaKey + '.title');
    const description = descriptionOverride || lookup('meta.' + metaKey + '.description');
    if (title !== undefined) document.title = title;
    if (description === undefined) return;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description);
  }

  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      let site = null;
      try {
        site = isFileProtocol() && bundledSite()
          ? bundledSite()
          : await fetchJSON(RES_ROOT + 'data/site.json');
      } catch (err) {
        site = bundledSite();
        if (!site) console.warn('[i18n] Could not read site config, using defaults.', err);
      }
      applySiteConfig(site);

      try {
        fallbackMessages = await loadLocaleFile(fallbackLocale);
      } catch (err) {
        console.error('[i18n] Could not load fallback language file.', err);
        fallbackMessages = Object.create(null);
      }

      const wanted = detectLocale();
      if (wanted !== fallbackLocale) {
        try {
          messages = await loadLocaleFile(wanted);
          current = wanted;
        } catch (err) {
          console.error('[i18n] Could not load language file:', wanted, err);
          current = fallbackLocale;
          messages = fallbackMessages;
        }
      } else {
        current = fallbackLocale;
        messages = fallbackMessages;
      }

      document.documentElement.classList.add('js');
      apply();
      return current;
    })();
    return initPromise;
  }

  async function setLocale(locale) {
    const target = matchLocale(locale);
    if (!target) return current;
    const seq = ++localeSeq;
    let nextMessages;
    try {
      nextMessages = target === fallbackLocale
        ? fallbackMessages
        : await loadLocaleFile(target);
    } catch (err) {
      console.error('[i18n] Could not switch language to', target, err);
      return current;
    }
    if (seq !== localeSeq) return current;

    current = target;
    messages = nextMessages;
    try {
      window.localStorage.setItem(LS_KEY, target);
    } catch (err) {
      /* switching still works without persistence */
    }

    const url = new URL(window.location.href);
    url.searchParams.set('lang', target);
    try {
      window.history.replaceState(null, '', url.href);
    } catch (err) {
      /* file:// pages may reject history updates; switching still works */
    }

    apply();
    const errors = [];
    listeners.forEach((listener) => {
      try {
        listener(current);
      } catch (err) {
        errors.push(err);
      }
    });
    errors.forEach((err) => console.error('[i18n] onChange listener failed.', err));
    return current;
  }

  function onChange(listener) {
    if (typeof listener !== 'function') return function () {};
    listeners.push(listener);
    return function () {
      const index = listeners.indexOf(listener);
      if (index !== -1) listeners.splice(index, 1);
    };
  }

  AM.i18n = {
    init,
    t,
    has,
    apply,
    applyMeta,
    setLocale,
    onChange,
    getLocale: () => current,
    getLocales: () => supported.slice()
  };
  AM.i18n.RES_ROOT = RES_ROOT;
})();
