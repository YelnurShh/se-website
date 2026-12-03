// Unit tests for the pure i18n helpers and the dictionaries (FR-08, FR-09, NFR-07, NFR-08).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGS, DEFAULT_LANG, normalizeLang, pickLanguage, lookup, parseAttrSpec,
  withLangParam, applyTranslations, t
} from '../assets/js/i18n.js';
import { LANGS, HTML_FILES, read, dict, leafKeys, FakeElement, fakeDocument } from './helpers.mjs';

test('FR-08 FR-09: normalizeLang accepts kk/ru/en in any case or region form and rejects the rest', () => {
  assert.deepEqual([...SUPPORTED_LANGS], ['kk', 'ru', 'en']);
  assert.equal(normalizeLang('ru'), 'ru');
  assert.equal(normalizeLang('RU'), 'ru');
  assert.equal(normalizeLang(' ru-RU '), 'ru');
  assert.equal(normalizeLang('en_GB'), 'en');
  assert.equal(normalizeLang('kk-KZ'), 'kk');
  for (const bad of ['de', 'kz', '', '   ', 'russian', null, undefined, 42, {}, ['ru']]) {
    assert.equal(normalizeLang(bad), null, `expected null for ${JSON.stringify(bad)}`);
  }
});

test('FR-09 AC-04: pickLanguage order is ?lang= > stored choice > English (browser language is not used)', () => {
  assert.equal(pickLanguage({ query: 'kk', stored: 'ru' }), 'kk');
  assert.equal(pickLanguage({ query: null, stored: 'ru' }), 'ru');
  assert.equal(pickLanguage({ query: 'xx', stored: 'kk' }), 'kk', 'unknown query is skipped');
  assert.equal(pickLanguage({ query: 'RU-ru' }), 'ru', 'case and region are normalised');
  assert.equal(pickLanguage({ stored: 'de' }), 'en', 'unknown stored value is skipped');
  assert.equal(pickLanguage({ browser: ['ru-RU', 'kk'] }), 'en', 'a Russian or Kazakh browser still starts in English');
  assert.equal(pickLanguage(), 'en');
  assert.equal(DEFAULT_LANG, 'en');
});

test('FR-08: lookup resolves dotted keys, returns only strings and ignores prototype keys', () => {
  const d = { nav: { home: 'Home' }, a: { b: { c: 'deep' } }, n: 5, obj: { x: 'y' } };
  assert.equal(lookup(d, 'nav.home'), 'Home');
  assert.equal(lookup(d, 'a.b.c'), 'deep');
  assert.equal(lookup(d, 'nav.missing'), undefined);
  assert.equal(lookup(d, 'nav.home.more'), undefined);
  assert.equal(lookup(d, 'n'), undefined, 'numbers are not text');
  assert.equal(lookup(d, 'obj'), undefined, 'objects are not text');
  assert.equal(lookup(d, '__proto__'), undefined);
  assert.equal(lookup(d, 'constructor.name'), undefined);
  assert.equal(lookup(d, 'nav.toString'), undefined);
  assert.equal(lookup(null, 'nav.home'), undefined);
  assert.equal(lookup(d, ''), undefined);
  assert.equal(lookup(d, 7), undefined);
  assert.equal(t('nav.home', d), 'Home');
});

test('FR-08: parseAttrSpec reads "attr:key; attr:key" and drops malformed pairs', () => {
  assert.deepEqual(parseAttrSpec('aria-label:common.navLabel'), [['aria-label', 'common.navLabel']]);
  assert.deepEqual(
    parseAttrSpec(' aria-label : common.navLabel ; placeholder:contact.topicPlaceholder ;'),
    [['aria-label', 'common.navLabel'], ['placeholder', 'contact.topicPlaceholder']]
  );
  assert.deepEqual(parseAttrSpec('nokey; :x; y:; ;'), []);
  assert.deepEqual(parseAttrSpec(undefined), []);
});

test('FR-09 AC-04: withLangParam adds ?lang= to internal links only, keeping query and hash', () => {
  assert.equal(withLangParam('education.html', 'ru'), 'education.html?lang=ru');
  assert.equal(withLangParam('contact.html#privacy', 'en'), 'contact.html?lang=en#privacy');
  assert.equal(withLangParam('index.html?lang=kk&x=1', 'ru'), 'index.html?lang=ru&x=1');
  assert.equal(withLangParam('https://github.com/YelnurShh', 'ru'), 'https://github.com/YelnurShh');
  assert.equal(withLangParam('//example.org/a.html', 'ru'), '//example.org/a.html');
  assert.equal(withLangParam('mailto:x', 'ru'), 'mailto:x');
  assert.equal(withLangParam('#main', 'ru'), '#main');
});

test('AC-03 FR-08: applyTranslations sets text, attributes, title, meta description and <html lang>', () => {
  for (const lang of LANGS) {
    const d = dict(lang);
    const h1 = new FakeElement('h1', { dataset: { i18n: 'home.title' }, text: 'fallback' });
    const missing = new FakeElement('p', { dataset: { i18n: 'no.such.key' }, text: 'keep me' });
    const nav = new FakeElement('nav', { dataset: { i18nAttr: 'aria-label:common.navLabel' } });
    const input = new FakeElement('input', { dataset: { i18nAttr: 'placeholder:contact.topicPlaceholder; title:no.key' } });
    const doc = fakeDocument({ page: 'home', elements: [h1, missing, nav, input] });

    applyTranslations(doc, d, lang);

    assert.equal(doc.documentElement.lang, lang);
    assert.equal(h1.textContent, d.home.title);
    assert.equal(missing.textContent, 'keep me', 'missing key keeps fallback text');
    assert.equal(nav.getAttribute('aria-label'), d.common.navLabel);
    assert.equal(input.getAttribute('placeholder'), d.contact.topicPlaceholder);
    assert.equal(input.getAttribute('title'), null);
    assert.equal(doc.title, d.meta.home.title);
    assert.equal(doc.meta.getAttribute('content'), d.meta.home.description);
  }
});

test('AC-11 NFR-05: applyTranslations writes markup-looking text as plain text', () => {
  const el = new FakeElement('p', { dataset: { i18n: 'x' } });
  const doc = fakeDocument({ page: 'none', elements: [el] });
  applyTranslations(doc, { x: '<img src=x onerror=alert(1)> & #' }, 'en');
  assert.equal(el.textContent, '<img src=x onerror=alert(1)> & #');
  assert.equal(doc.title, 'old title', 'unknown page keeps the title');
  // Source rule: no innerHTML / outerHTML / insertAdjacentHTML / document.write anywhere in the JS.
  for (const file of ['main.js', 'i18n.js', 'nav.js', 'contact.js']) {
    const src = read(`assets/js/${file}`).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, file);
  }
});

test('NFR-07 NFR-08: kk, ru and en dictionaries have exactly the same keys and no empty values', () => {
  const keys = Object.fromEntries(LANGS.map((l) => [l, leafKeys(dict(l)).sort()]));
  assert.deepEqual(keys.kk, keys.en, 'kk vs en keys');
  assert.deepEqual(keys.ru, keys.en, 'ru vs en keys');
  for (const lang of LANGS) {
    const d = dict(lang);
    for (const key of keys[lang]) {
      const value = lookup(d, key);
      assert.equal(typeof value, 'string', `${lang}:${key} must be a string`);
      assert.notEqual(value.trim(), '', `${lang}:${key} is empty`);
      assert.ok(!value.includes('�'), `${lang}:${key} contains a replacement character`);
    }
  }
  // Kazakh-specific letters are present in the Kazakh dictionary (UTF-8 kept intact).
  const kkText = JSON.stringify(dict('kk'));
  for (const ch of ['ә', 'ғ', 'қ', 'ң', 'ө', 'ұ', 'ү', 'і']) assert.ok(kkText.includes(ch), `kk.json lacks ${ch}`);
});

test('FR-08 NFR-07: every data-i18n / data-i18n-attr key and every page title exists in all dictionaries', () => {
  const dicts = Object.fromEntries(LANGS.map((l) => [l, dict(l)]));
  const problems = [];
  for (const file of HTML_FILES) {
    const html = read(file);
    const page = html.match(/<body[^>]*data-page="([^"]+)"/)?.[1];
    assert.ok(page, `${file} has <body data-page>`);
    const keys = [
      ...[...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]),
      ...[...html.matchAll(/data-i18n-attr="([^"]+)"/g)].flatMap((m) => parseAttrSpec(m[1]).map((p) => p[1])),
      `meta.${page}.title`, `meta.${page}.description`
    ];
    for (const lang of LANGS) {
      for (const key of keys) if (lookup(dicts[lang], key) === undefined) problems.push(`${file} ${lang}:${key}`);
    }
    // The English fallback in the HTML equals the en dictionary: title, description and every data-i18n text.
    const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const title = html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1];
    assert.equal(unescape(title), dicts.en.meta[page].title, `${file} <title> fallback is the English title`);
    assert.match(html, /<html lang="en">/, `${file} declares lang="en"`);
    for (const m of html.matchAll(/<(\w+)[^>]*\sdata-i18n="([^"]+)"[^>]*>([^<]*)<\/\1>/g)) {
      if (unescape(m[3]) !== lookup(dicts.en, m[2])) problems.push(`${file} fallback text of ${m[2]} is not the English text`);
    }
  }
  assert.deepEqual(problems, []);
});
