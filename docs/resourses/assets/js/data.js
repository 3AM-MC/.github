(function () {
  'use strict';

  const AM = (window.AM = window.AM || {});
  const scriptEl = document.currentScript;
  const RES_ROOT = new URL('../../', scriptEl.src).href;
  const SITE_ROOT = new URL('../', RES_ROOT).href;
  const cache = new Map();

  function bundledData(name) {
    const bundle = window.AM_BUNDLE;
    if (!bundle || !bundle.data) return undefined;
    const key = String(name).replace(/^data\//, '');
    if (Object.prototype.hasOwnProperty.call(bundle.data, key)) {
      return bundle.data[key];
    }
    return Object.prototype.hasOwnProperty.call(bundle.data, name) ? bundle.data[name] : undefined;
  }

  function getJSON(name) {
    if (!cache.has(name)) {
      const url = new URL(name, RES_ROOT).href;
      const offline = bundledData(name);
      const job = window.location.protocol === 'file:' && offline !== undefined
        ? Promise.resolve(offline)
        : fetch(url, { cache: 'no-cache' }).then((res) => {
          if (!res.ok) throw new Error('Data request failed: ' + name + ' (HTTP ' + res.status + ')');
          return res.json();
        }).catch((err) => {
          if (offline !== undefined) {
            console.info('[data] Using bundled data for', name);
            return offline;
          }
          throw err;
        })
      cache.set(name, job);
    }
    return cache.get(name);
  }

  function assetUrl(path) {
    if (!path) return '';
    if (/^(https?:)?\/\//i.test(path) || path.indexOf('data:') === 0) return path;
    return new URL(String(path).replace(/^\/+/, ''), RES_ROOT).href;
  }

  function pageUrl(page, params) {
    const url = new URL('pages/' + page, SITE_ROOT);
    if (params) {
      Object.keys(params).forEach((key) => {
        const value = params[key];
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, value);
        }
      });
    }
    return url.href;
  }

  function homeUrl() {
    return new URL('index.html', SITE_ROOT).href;
  }

  function sortedMods(mods) {
    return ((mods && mods.items) || [])
      .slice()
      .sort((a, b) => (a.order == null ? 1e9 : a.order) - (b.order == null ? 1e9 : b.order));
  }

  function sortedGenerators(generators) {
    return ((generators && generators.items) || [])
      .slice()
      .sort((a, b) => {
        const featureDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (featureDiff !== 0) return featureDiff;
        return (a.order == null ? 1e9 : a.order) - (b.order == null ? 1e9 : b.order);
      });
  }

  AM.data = {
    RES_ROOT,
    SITE_ROOT,
    assetUrl,
    pageUrl,
    homeUrl,
    sortedMods,
    sortedGenerators,
    getSite: () => getJSON('data/site.json'),
    getShowcase: () => getJSON('data/showcase.json'),
    getMods: () => getJSON('data/mods.json'),
    getGenerators: () => getJSON('data/generators.json'),
    getMcreatorProjects: () => getJSON('data/mcreator-projects.json')
  };
})();
