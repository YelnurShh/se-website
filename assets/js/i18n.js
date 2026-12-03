// Runtime language switching (kk / ru / en) from JSON dictionaries.
// Pure helpers at the top are DOM-free so they can be unit-tested in Node.
// Text is only ever written with textContent / setAttribute, never innerHTML.

export const SUPPORTED_LANGS = Object.freeze(['kk', 'ru', 'en']);
export const DEFAULT_LANG = 'kk';
export const STORAGE_KEY = 'lang';
export const CHANGE_EVENT = 'i18n:change';

/** Returns a supported language code for values like "ru", "RU", "ru-RU", "en_GB", or null. */
export function normalizeLang(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGS.includes(code) ? code : null;
}

/**
 * Picks the language: ?lang= in the URL, then the stored choice, then the browser languages,
 * then Kazakh. Unknown values are skipped, so the final fallback is always DEFAULT_LANG.
 */
export function pickLanguage({ query = null, stored = null, browser = [] } = {}) {
  const fromBrowser = (Array.isArray(browser) ? browser : [browser]).map(normalizeLang).find(Boolean);
  return normalizeLang(query) ?? normalizeLang(stored) ?? fromBrowser ?? DEFAULT_LANG;
}

/** Looks up a dotted key ("nav.home") in a dictionary. Returns a string or undefined. */
export function lookup(dict, key) {
  if (!dict || typeof key !== 'string' || key === '') return undefined;
  let node = dict;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object' || !Object.hasOwn(node, part)) return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Parses data-i18n-attr values such as "aria-label:common.navLabel; placeholder:contact.topicPlaceholder". */
export function parseAttrSpec(spec) {
  if (typeof spec !== 'string') return [];
  return spec
    .split(';')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const i = pair.indexOf(':');
      return i > 0 ? [pair.slice(0, i).trim(), pair.slice(i + 1).trim()] : null;
    })
    .filter((pair) => pair && pair[0] && pair[1]);
}

/** Returns href with ?lang=<lang> set, keeping other parameters and the hash. Absolute/external URLs are untouched. */
export function withLangParam(href, lang) {
  if (typeof href !== 'string' || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//') || href.startsWith('#')) {
    return href;
  }
  const hashIndex = href.indexOf('#');
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const rest = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const qIndex = rest.indexOf('?');
  const path = qIndex >= 0 ? rest.slice(0, qIndex) : rest;
  const params = new URLSearchParams(qIndex >= 0 ? rest.slice(qIndex + 1) : '');
  params.set('lang', lang);
  return `${path}?${params.toString()}${hash}`;
}

// ---------------------------------------------------------------------------
// Browser state
// ---------------------------------------------------------------------------

const state = { lang: DEFAULT_LANG, dict: null };
const cache = new Map();
let requestId = 0;

export function currentLang() {
  return state.lang;
}

/** Translates a key with the loaded dictionary (or the one given). Returns undefined when missing. */
export function t(key, dict = state.dict) {
  return lookup(dict, key);
}

export async function loadDictionary(lang, fetchImpl = globalThis.fetch) {
  const code = normalizeLang(lang);
  if (!code) throw new Error(`Unsupported language: ${lang}`);
  if (cache.has(code)) return cache.get(code);
  const url = new URL(`../../content/i18n/${code}.json`, import.meta.url);
  const response = await fetchImpl(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const dict = await response.json();
  if (!dict || typeof dict !== 'object') throw new Error(`Invalid dictionary for ${code}`);
  cache.set(code, dict);
  return dict;
}

function readStored() {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function remember(lang) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage blocked: the ?lang= parameter still keeps the choice */
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('lang') !== lang) {
      url.searchParams.set('lang', lang);
      window.history.replaceState(window.history.state, '', url);
    }
  } catch {
    /* history API unavailable (e.g. file://) */
  }
}

/** Writes the dictionary into the document. */
export function applyTranslations(doc, dict, lang) {
  doc.documentElement.lang = lang;

  doc.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = lookup(dict, el.dataset.i18n);
    if (value !== undefined) el.textContent = value;
  });

  doc.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    for (const [attr, key] of parseAttrSpec(el.dataset.i18nAttr)) {
      const value = lookup(dict, key);
      if (value !== undefined) el.setAttribute(attr, value);
    }
  });

  const page = doc.body?.dataset.page;
  if (page) {
    const title = lookup(dict, `meta.${page}.title`);
    if (title !== undefined) doc.title = title;
    const description = lookup(dict, `meta.${page}.description`);
    const meta = doc.querySelector('meta[name="description"]');
    if (meta && description !== undefined) meta.setAttribute('content', description);
  }
}

function markLanguage(doc, lang) {
  doc.querySelectorAll('button[data-lang]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  });
  // Internal links carry the language too, so the choice survives even without localStorage.
  doc.querySelectorAll('a[href]').forEach((a) => {
    if (a.target === '_blank') return;
    const raw = a.dataset.hrefBase ?? a.getAttribute('href');
    if (!/\.html(?:[?#]|$)/.test(raw)) return;
    a.dataset.hrefBase = raw;
    a.setAttribute('href', withLangParam(raw, lang));
  });
}

/**
 * Loads and applies a language. If the file cannot be loaded, Kazakh is used instead
 * (or the Kazakh text already in the HTML stays) and a short notice is shown.
 */
export async function setLanguage(lang, { doc = document, persist = true } = {}) {
  const id = ++requestId;
  let code = normalizeLang(lang) ?? DEFAULT_LANG;
  let dict = null;
  let failed = false;

  try {
    dict = await loadDictionary(code);
  } catch (error) {
    failed = true;
    console.warn('[i18n]', error);
    code = DEFAULT_LANG;
    try {
      dict = await loadDictionary(DEFAULT_LANG);
    } catch (fallbackError) {
      console.warn('[i18n]', fallbackError);
    }
  }

  if (id !== requestId) return state.lang; // a newer request won

  if (dict) applyTranslations(doc, dict, code);
  else doc.documentElement.lang = DEFAULT_LANG; // the HTML fallback text is Kazakh

  state.lang = code;
  state.dict = dict;
  markLanguage(doc, code);
  // "loaded" once a dictionary is applied, "fallback" when the Kazakh HTML text stays; used by the browser tests.
  doc.documentElement.dataset.i18nState = dict ? (failed ? 'fallback' : 'loaded') : 'fallback';

  const notice = doc.getElementById('i18n-notice');
  if (notice) notice.hidden = !failed;

  if (persist && !failed) remember(code);
  doc.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { lang: code, failed } }));
  return code;
}

export function initI18n(doc = document) {
  doc.querySelectorAll('button[data-lang]').forEach((button) => {
    button.addEventListener('click', () => setLanguage(button.dataset.lang, { doc }));
  });
  const query = new URLSearchParams(window.location.search).get('lang');
  const browser = navigator.languages?.length ? navigator.languages : [navigator.language];
  return setLanguage(pickLanguage({ query, stored: readStored(), browser }), { doc });
}
