// Unit tests for loading dictionaries and the graceful fallback (AC-05, R-04, FR-08, FR-09).
// Runs in its own process, so the module-level dictionary cache starts empty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadDictionary, setLanguage, currentLang, t, CHANGE_EVENT } from '../assets/js/i18n.js';
import { dict, FakeElement, fakeDocument } from './helpers.mjs';

/** fetch replacement that serves content/i18n/*.json from disk and fails for the languages in `broken`. */
function diskFetch(broken = new Set(), calls = []) {
  return async (url) => {
    const href = String(url);
    calls.push(href);
    const lang = href.match(/i18n\/(\w+)\.json$/)?.[1];
    if (broken.has(lang)) return { ok: false, status: 404, json: async () => { throw new Error('404'); } };
    const text = await readFile(fileURLToPath(href), 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(text) };
  };
}

function pageElements() {
  return {
    h1: new FakeElement('h1', { dataset: { i18n: 'home.title' }, text: 'Shakhar Yelnur' }),
    notice: new FakeElement('p', { id: 'i18n-notice', dataset: { i18n: 'common.loadError' }, text: 'en notice', attrs: { hidden: '' } }),
    buttons: ['kk', 'ru', 'en'].map((l) => new FakeElement('button', { dataset: { lang: l }, attrs: { 'aria-pressed': String(l === 'en') } })),
    link: new FakeElement('a', { attrs: { href: 'education.html' } }),
    external: new FakeElement('a', { attrs: { href: 'https://github.com/YelnurShh', target: '_blank' } })
  };
}

test('FR-08: loadDictionary fetches content/i18n/<lang>.json, caches it and rejects bad input', async () => {
  const calls = [];
  const en = await loadDictionary('EN', diskFetch(new Set(), calls));
  assert.equal(en.nav.home, 'Home');
  assert.match(calls[0], /\/content\/i18n\/en\.json$/);
  await loadDictionary('en', diskFetch(new Set(), calls));
  assert.equal(calls.length, 1, 'second call is served from the cache');
  await assert.rejects(loadDictionary('de', diskFetch()), /Unsupported language/);
  await assert.rejects(loadDictionary('ru', diskFetch(new Set(['ru']))), /HTTP 404/);
});

test('AC-05: when every dictionary fails (en too), the English HTML text stays, lang="en" and the notice shows', async (t_) => {
  t_.mock.method(console, 'warn', () => {});
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('network down'); };
  try {
    const el = pageElements();
    const doc = fakeDocument({ elements: [el.h1, el.notice, ...el.buttons] });
    const result = await setLanguage('ru', { doc, persist: false });
    assert.equal(result, 'en');
    assert.equal(doc.documentElement.lang, 'en');
    assert.equal(el.h1.textContent, 'Shakhar Yelnur', 'HTML fallback text untouched');
    assert.equal(el.notice.hidden, false);
    assert.deepEqual(el.buttons.map((b) => b.getAttribute('aria-pressed')), ['false', 'false', 'true']);
  } finally {
    globalThis.fetch = original;
  }
});

test('AC-05 R-04: when a dictionary cannot be loaded, English is used and the notice is shown', async (t_) => {
  const warn = t_.mock.method(console, 'warn', () => {});
  const original = globalThis.fetch;
  globalThis.fetch = diskFetch(new Set(['ru']));
  try {
    const el = pageElements();
    const doc = fakeDocument({ page: 'home', elements: [el.h1, el.notice, ...el.buttons, el.link, el.external] });
    const result = await setLanguage('ru', { doc, persist: false });

    assert.equal(result, 'en');
    assert.equal(currentLang(), 'en');
    assert.equal(doc.documentElement.lang, 'en');
    assert.equal(el.h1.textContent, dict('en').home.title, 'readable English text stays');
    assert.equal(el.notice.hidden, false, 'notice is shown');
    assert.equal(el.notice.textContent, dict('en').common.loadError);
    assert.equal(doc.documentElement.dataset.i18nState, 'fallback', 'loading finished, fallback used');
    assert.deepEqual(el.buttons.map((b) => b.getAttribute('aria-pressed')), ['false', 'false', 'true']);
    assert.equal(doc.events.at(-1).type, CHANGE_EVENT);
    assert.deepEqual(doc.events.at(-1).detail, { lang: 'en', failed: true });
    assert.ok(warn.mock.callCount() >= 1, 'the failure is logged with console.warn, not thrown');
  } finally {
    globalThis.fetch = original;
  }
});

test('AC-03 AC-04 FR-08: setLanguage applies a working language, hides the notice and tags internal links', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = diskFetch();
  try {
    const el = pageElements();
    const doc = fakeDocument({ page: 'home', elements: [el.h1, el.notice, ...el.buttons, el.link, el.external] });
    const result = await setLanguage('en', { doc, persist: false });
    assert.equal(result, 'en');
    assert.equal(doc.documentElement.lang, 'en');
    assert.equal(doc.documentElement.dataset.i18nState, 'loaded', 'loading finished');
    assert.equal(doc.title, dict('en').meta.home.title);
    assert.equal(el.h1.textContent, 'Shakhar Yelnur');
    assert.equal(el.notice.hidden, true);
    assert.deepEqual(el.buttons.map((b) => b.getAttribute('aria-pressed')), ['false', 'false', 'true']);
    assert.equal(el.link.getAttribute('href'), 'education.html?lang=en');
    assert.equal(el.external.getAttribute('href'), 'https://github.com/YelnurShh', 'new-tab links untouched');
    assert.equal(t('form.errors.topicRequired'), 'Please enter a topic.');

    // Switching again rewrites from the original href, not from the already tagged one.
    await setLanguage('kk', { doc, persist: false });
    assert.equal(el.link.getAttribute('href'), 'education.html?lang=kk');
    assert.equal(doc.documentElement.lang, 'kk');
  } finally {
    globalThis.fetch = original;
  }
});
