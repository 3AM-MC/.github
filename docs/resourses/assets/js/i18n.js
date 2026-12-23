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

  const switchControllers = new WeakMap();
  let switchSeq = 0;

  function closeSwitchMenu(ctrl, restoreFocus) {
    if (!ctrl || !ctrl.open) return;
    ctrl.open = false;
    if (ctrl.menu) ctrl.menu.hidden = true;
    if (ctrl.trigger) {
      ctrl.trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus) ctrl.trigger.focus({ preventScroll: true });
    }
  }

  function focusSwitchOption(ctrl, index) {
    if (!ctrl.options.length) return;
    const next = ((index % ctrl.options.length) + ctrl.options.length) % ctrl.options.length;
    ctrl.activeIndex = next;
    ctrl.options[next].focus();
  }

  function openSwitchMenu(ctrl) {
    if (!ctrl.menu || !ctrl.trigger) return;
    ctrl.open = true;
    ctrl.menu.hidden = false;
    ctrl.trigger.setAttribute('aria-expanded', 'true');
    const selected = ctrl.options.findIndex(
      (option) => option.getAttribute('aria-selected') === 'true'
    );
    focusSwitchOption(ctrl, selected >= 0 ? selected : 0);
  }

  function chooseSwitchLocale(container, ctrl, locale) {
    closeSwitchMenu(ctrl, false);
    setLocale(locale).then(() => {
      const fresh = switchControllers.get(container);
      if (fresh && fresh.trigger) fresh.trigger.focus({ preventScroll: true });
    });
  }

  function getSwitchController(container) {
    let ctrl = switchControllers.get(container);
    if (ctrl) return ctrl;
    ctrl = { open: false, trigger: null, menu: null, options: [], activeIndex: -1 };
    switchControllers.set(container, ctrl);

    container.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-lang-trigger]');
      if (trigger && trigger === ctrl.trigger) {
        if (ctrl.open) closeSwitchMenu(ctrl, false);
        else openSwitchMenu(ctrl);
        return;
      }
      const option = event.target.closest('[data-lang-option]');
      if (option && ctrl.menu && ctrl.menu.contains(option)) {
        chooseSwitchLocale(container, ctrl, option.getAttribute('data-lang-option'));
      }
    });

    container.addEventListener('keydown', (event) => {
      const key = event.key;
      if (event.target === ctrl.trigger) {
        if (key === 'ArrowDown' || key === 'ArrowUp') {
          event.preventDefault();
          if (!ctrl.open) openSwitchMenu(ctrl);
          else focusSwitchOption(ctrl, ctrl.activeIndex + (key === 'ArrowDown' ? 1 : -1));
        } else if (key === 'Escape' && ctrl.open) {
          event.preventDefault();
          event.stopPropagation();
          closeSwitchMenu(ctrl, true);
        }
        return;
      }
      const index = ctrl.options.indexOf(event.target);
      if (index === -1) return;
      if (key === 'ArrowDown') {
        event.preventDefault();
        focusSwitchOption(ctrl, index + 1);
      } else if (key === 'ArrowUp') {
        event.preventDefault();
        focusSwitchOption(ctrl, index - 1);
      } else if (key === 'Home') {
        event.preventDefault();
        focusSwitchOption(ctrl, 0);
      } else if (key === 'End') {
        event.preventDefault();
        focusSwitchOption(ctrl, ctrl.options.length - 1);
      } else if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        chooseSwitchLocale(container, ctrl, ctrl.options[index].getAttribute('data-lang-option'));
      } else if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeSwitchMenu(ctrl, true);
      } else if (key === 'Tab') {
        closeSwitchMenu(ctrl, false);
      }
    });

    container.addEventListener('focusout', (event) => {
      if (!ctrl.open) return;
      const next = event.relatedTarget;
      if (next && !container.contains(next)) closeSwitchMenu(ctrl, false);
    });

    document.addEventListener('pointerdown', (event) => {
      if (ctrl.open && !container.contains(event.target)) closeSwitchMenu(ctrl, false);
    });
    return ctrl;
  }

  function renderSwitches() {
    document.querySelectorAll('[data-lang-switch]').forEach((container) => {
      const ctrl = getSwitchController(container);
      const menuId = 'lang-menu-' + (++switchSeq);

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'lang-switch__trigger';
      trigger.setAttribute('data-lang-trigger', '');
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', menuId);
      trigger.setAttribute('aria-label', t('lang.label'));

      const value = document.createElement('span');
      value.className = 'lang-switch__value';
      value.setAttribute('data-lang-value', '');
      value.textContent = languageLabel(current);
      const chevron = document.createElement('span');
      chevron.className = 'lang-switch__chevron';
      chevron.setAttribute('aria-hidden', 'true');
      trigger.appendChild(value);
      trigger.appendChild(chevron);

      const menu = document.createElement('ul');
      menu.className = 'lang-switch__menu';
      menu.id = menuId;
      menu.setAttribute('data-lang-menu', '');
      menu.setAttribute('role', 'listbox');
      menu.setAttribute('aria-label', t('lang.label'));
      menu.hidden = true;

      const options = supported.map((locale) => {
        const option = document.createElement('li');
        option.className = 'lang-switch__option';
        option.setAttribute('role', 'option');
        option.setAttribute('data-lang-option', locale);
        option.setAttribute('aria-selected', locale === current ? 'true' : 'false');
        option.tabIndex = -1;

        const text = document.createElement('span');
        text.className = 'lang-switch__option-label';
        text.textContent = languageLabel(locale);

        const check = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        check.setAttribute('class', 'lang-switch__check');
        check.setAttribute('viewBox', '0 0 16 16');
        check.setAttribute('width', '14');
        check.setAttribute('height', '14');
        check.setAttribute('aria-hidden', 'true');
        check.setAttribute('focusable', 'false');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M3.2 8.4l3 3 6.6-7');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        check.appendChild(path);

        option.appendChild(text);
        option.appendChild(check);
        menu.appendChild(option);
        return option;
      });

      ctrl.trigger = trigger;
      ctrl.menu = menu;
      ctrl.options = options;
      ctrl.activeIndex = -1;
      ctrl.open = false;
      container.replaceChildren(trigger, menu);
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
