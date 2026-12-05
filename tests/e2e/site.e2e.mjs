// Browser tests (Playwright + Node built-in runner).
//
//   npm run test:e2e                         starts scripts/serve.mjs on a free port and tests it
//   BASE_URL=https://<host>/ npm run test:e2e   tests a deployed copy instead (e.g. InfinityFree)
//
// Environment:
//   BASE_URL           site to test (default: local server started by this script)
//   BROWSERS           comma list of "chrome" (Google Chrome, channel "chrome") and "chromium" (bundled)
//   SHOT_DIR           folder for screenshots (default tests/output/)
//   PLAYWRIGHT_MODULE  path (or file: URL) of a Playwright index.mjs to use; if unset, the normal
//                      `playwright` package is imported (install it outside this repo, e.g. globally)
//   CHROMIUM_EXECUTABLE  explicit path for the "chromium" run; by default Playwright's own build is used, and if
//                      that exact revision is not installed, the newest Playwright Chromium in ms-playwright/ is used
//
// Free hosts such as InfinityFree answer the first request of a new visitor with a JavaScript check page that sets
// a technical cookie (__test) and reloads. For a deployed BASE_URL the suite passes this check once in a real browser
// and then sends the host's cookies (and a browser User-Agent) with every request; the page code itself is unchanged.
// Nothing is ever opened on GitHub: window.open is stubbed for the form and github.com is routed to a stub page.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, readdir, access } from 'node:fs/promises';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { lookup } from '../../assets/js/i18n.js';
import { ISSUE_URL } from '../../assets/js/contact.js';

// No local path is committed: Playwright comes from PLAYWRIGHT_MODULE when it is set, otherwise from `playwright`.
const { chromium } = await (process.env.PLAYWRIGHT_MODULE
  ? import(process.env.PLAYWRIGHT_MODULE.startsWith('file:')
    ? process.env.PLAYWRIGHT_MODULE
    : pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE)).href)
  : import('playwright'));

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SHOT_DIR = path.resolve(ROOT, process.env.SHOT_DIR || 'tests/output');
const BROWSERS = (process.env.BROWSERS || 'chrome,chromium').split(',').map((s) => s.trim()).filter(Boolean);
const LANGS = ['kk', 'ru', 'en'];
const PAGES = [
  { file: 'index.html', page: 'home' },
  { file: 'education.html', page: 'education' },
  { file: 'life.html', page: 'life' },
  { file: 'projects.html', page: 'projects' },
  { file: 'plans.html', page: 'plans' },
  { file: 'contact.html', page: 'contact' }
];
const NOT_FOUND = { file: 'no-such-page-e2e.html', page: 'notFound' };
const VIEWPORTS = {
  narrow: { width: 320, height: 640 }, // NFR-01 minimum width (review R-01)
  mobile: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 }
};
const KAZAKH_ONLY = /[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/;

let BASE = process.env.BASE_URL;
const hostCookies = new WeakMap(); // browser -> cookies set by the hosting provider's bot check (deployed BASE_URL only)
let fetchHeaders = {};
const get = (u) => fetch(u, { headers: fetchHeaders });
let server;
const dicts = {};

// ---------------------------------------------------------------------------
// Server and fixtures
// ---------------------------------------------------------------------------

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

async function startServer() {
  const port = await freePort();
  server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs')], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start in 10 s')), 10_000);
    server.stdout.on('data', (chunk) => { if (String(chunk).includes('Serving')) { clearTimeout(timer); resolve(); } });
    server.once('exit', (code) => reject(new Error(`server exited with ${code}`)));
  });
  return `http://127.0.0.1:${port}/`;
}

before(async () => {
  if (!BASE) BASE = await startServer();
  if (!BASE.endsWith('/')) BASE += '/';
  console.log(`# BASE_URL ${BASE}  browsers: ${BROWSERS.join(', ')}  screenshots: ${SHOT_DIR}`);
  if (process.env.BASE_URL) {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
      const { cookies, ua } = await passHostCheck(b);
      fetchHeaders = { 'user-agent': ua, cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') };
      console.log(`# host cookies after the bot check (Node fetch): ${cookies.map((c) => c.name).join(', ') || 'none'}`);
    } finally { await b.close(); }
  }
  for (const lang of LANGS) {
    const res = await get(new URL(`content/i18n/${lang}.json`, BASE));
    assert.equal(res.status, 200, `${lang}.json is served`);
    dicts[lang] = await res.json();
  }
  await mkdir(SHOT_DIR, { recursive: true });
});

after(() => server?.kill());

/**
 * Opens the deployed site once in the given browser and returns the cookies the host's bot check set there.
 * The check cookie is accepted only from the same kind of browser, so every browser passes the check itself.
 */
async function passHostCheck(b) {
  const ctx = await b.newContext();
  try {
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('body[data-page]', { timeout: 30000 }); // the real page, after any check reload
    return { cookies: await ctx.cookies(BASE), ua: await page.evaluate(() => navigator.userAgent) };
  } finally { await ctx.close(); }
}

/** chrome = installed Google Chrome; chromium = Playwright's bundled Chromium (Chrome for Testing). */
async function launch(name) {
  if (name === 'chrome') return chromium.launch({ channel: 'chrome' });
  if (process.env.CHROMIUM_EXECUTABLE) return chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
  try {
    return await chromium.launch();
  } catch (error) {
    if (!/Executable doesn't exist/.test(error.message)) throw error;
    // The Playwright package expects a revision that is not downloaded; use the newest installed Playwright Chromium.
    const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
    const dirs = (await readdir(cache).catch(() => []))
      .filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const dir of dirs) {
      const exe = path.join(cache, dir, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
      if (await access(exe).then(() => true, () => false)) {
        console.log(`# chromium: expected Playwright revision missing, using installed ${dir} (${exe})`);
        return chromium.launch({ executablePath: exe });
      }
    }
    throw error;
  }
}

const url = (file, lang) => new URL(file + (lang ? `?lang=${lang}` : ''), BASE).href;

/** Opens a page in a fresh context and records console errors, page errors and every request. */
async function open(browser, file, { lang, viewport = VIEWPORTS.desktop, locale = 'en-US', javaScriptEnabled = true, init } = {}) {
  const context = await browser.newContext({ viewport, locale, javaScriptEnabled });
  const cookies = hostCookies.get(browser);
  if (cookies?.length) await context.addCookies(cookies);
  // github.com is never contacted: every request there gets a local stub page.
  await context.route(/^https:\/\/github\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>stub</title>stub' }));
  const page = await context.newPage();
  const log = { errors: [], requests: [] };
  page.on('console', (msg) => { if (msg.type() === 'error') log.errors.push(`console: ${msg.text()} @ ${msg.location().url}`); });
  page.on('pageerror', (err) => log.errors.push(`pageerror: ${err.message}`));
  page.on('request', (req) => log.requests.push(req.url()));
  if (init) await init(page, context);
  const response = file ? await page.goto(url(file, lang)) : null;
  if (file && lang && javaScriptEnabled) await waitLang(page, lang);
  return { context, page, response, log, close: () => context.close() };
}

/** Waits until the dictionary request is finished, the switcher marks `lang` as active and <html lang> matches. */
function waitLang(page, lang) {
  return page.waitForFunction((l) =>
    Boolean(document.documentElement.dataset.i18nState) &&
    document.documentElement.lang === l &&
    document.querySelector(`button[data-lang="${l}"]`)?.getAttribute('aria-pressed') === 'true', lang, { timeout: 5000 });
}

async function switchTo(page, lang) {
  await page.click(`button[data-lang="${lang}"]`);
  await waitLang(page, lang);
}

/** Compares every data-i18n / data-i18n-attr element, title and description with the dictionary. */
async function translationMismatches(page, pageName, lang) {
  const found = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.content,
    texts: [...document.querySelectorAll('[data-i18n]')].map((el) => [el.dataset.i18n, el.textContent]),
    attrs: [...document.querySelectorAll('[data-i18n-attr]')].flatMap((el) =>
      el.dataset.i18nAttr.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
        const [attr, key] = p.split(':').map((s) => s.trim());
        return [key, el.getAttribute(attr)];
      }))
  }));
  const d = dicts[lang];
  const bad = [];
  if (found.lang !== lang) bad.push(`<html lang>=${found.lang}`);
  if (found.title !== d.meta[pageName].title) bad.push(`title "${found.title}"`);
  if (found.description !== d.meta[pageName].description) bad.push(`description "${found.description}"`);
  for (const [key, value] of [...found.texts, ...found.attrs]) {
    const expected = lookup(d, key);
    if (expected === undefined) bad.push(`missing key ${key}`);
    else if (value !== expected) bad.push(`${key}: "${value}" != "${expected}"`);
  }
  return bad;
}

// ---------------------------------------------------------------------------
// Tests, run once per browser
// ---------------------------------------------------------------------------

for (const browserName of BROWSERS) {
  describe(`[${browserName}]`, () => {
    let browser;

    before(async () => {
      browser = await launch(browserName);
      console.log(`# ${browserName}: ${browser.version()}`);
      if (process.env.BASE_URL) {
        const { cookies } = await passHostCheck(browser);
        hostCookies.set(browser, cookies);
        console.log(`# ${browserName}: host cookies after the bot check: ${cookies.map((c) => c.name).join(', ') || 'none'}`);
      }
    });
    after(async () => browser?.close());

    test(`[${browserName}] AC-01 FR-01: Home shows name, KBTU, major and links to all sections`, async () => {
      const { page, response, close } = await open(browser, 'index.html', { lang: 'en' });
      try {
        assert.equal(response.status(), 200);
        assert.equal(await page.locator('h1').innerText(), 'Shakhar Yelnur');
        const main = await page.locator('main').innerText();
        assert.match(main, /KBTU/);
        assert.match(main, /Information Systems/);
        for (const target of ['education', 'life', 'projects', 'plans', 'contact']) {
          assert.ok(await page.locator(`main a[href^="${target}.html"]`).count() >= 1, `main links to ${target}`);
          assert.equal(await page.locator(`nav a[data-nav="${target}"]`).count(), 1, `nav links to ${target}`);
        }
        assert.ok(await page.locator('.lang-switch').isVisible(), 'language selector visible (FR-01)');
      } finally { await close(); }
    });

    test(`[${browserName}] AC-02 FR-07 NFR-02: navigation reaches every page from every page and marks the current one`, async () => {
      const { page, close } = await open(browser, null);
      try {
        for (const from of [...PAGES, NOT_FOUND]) {
          for (const to of PAGES) {
            await page.goto(url(from.file, 'en'));
            await waitLang(page, 'en');
            const [res] = await Promise.all([
              page.waitForNavigation(),
              page.click(`nav a[data-nav="${to.page}"]`)
            ]);
            assert.equal(res.status(), 200, `${from.file} -> ${to.file}`);
            assert.equal(new URL(page.url()).pathname.split('/').pop(), to.file, `${from.file} -> ${to.file}`);
            await waitLang(page, 'en');
            const current = await page.locator('nav a[aria-current="page"]').evaluateAll((els) => els.map((e) => e.dataset.nav));
            assert.deepEqual(current, [to.page], `aria-current on ${to.file}`);
          }
        }
      } finally { await close(); }
    });

    test(`[${browserName}] AC-03 FR-08: switching ҚАЗ/РУС/ENG on every page translates all text, attributes, title, description and <html lang>`, async () => {
      const { page, close } = await open(browser, null);
      try {
        for (const p of [...PAGES, NOT_FOUND]) {
          await page.goto(url(p.file, 'en'));
          await waitLang(page, 'en');
          for (const lang of ['kk', 'ru', 'en']) {
            const before = page.url();
            await switchTo(page, lang);
            assert.equal(page.url().split('?')[0], before.split('?')[0], 'no reload / navigation');
            assert.deepEqual(await translationMismatches(page, p.page, lang), [], `${p.file} ${lang}`);
            const pressed = await page.locator('button[data-lang][aria-pressed="true"]').evaluateAll((b) => b.map((x) => x.dataset.lang));
            assert.deepEqual(pressed, [lang]);
            // No text of another language is left behind (lang buttons excluded).
            const text = await page.evaluate(() => {
              const clone = document.body.cloneNode(true);
              clone.querySelector('.lang-switch')?.remove();
              return clone.textContent;
            });
            if (lang === 'en') assert.doesNotMatch(text, /[Ѐ-ӿ]/, `${p.file}: Cyrillic left in English`);
            if (lang === 'ru') assert.doesNotMatch(text, KAZAKH_ONLY, `${p.file}: Kazakh letters left in Russian`);
            if (lang === 'kk') assert.match(text, KAZAKH_ONLY);
          }
        }
      } finally { await close(); }
    });

    test(`[${browserName}] AC-04 FR-09: a language chosen on one page is used on the next page and after reopening`, async () => {
      const { page, context, close } = await open(browser, 'index.html', { lang: 'en' });
      try {
        await switchTo(page, 'ru');
        assert.match(page.url(), /[?&]lang=ru/, 'URL carries ?lang=ru');
        assert.match(await page.locator('nav a[data-nav="education"]').getAttribute('href'), /lang=ru/);
        await Promise.all([page.waitForNavigation(), page.click('nav a[data-nav="education"]')]);
        await waitLang(page, 'ru');
        assert.equal(await page.locator('h1').innerText(), dicts.ru.education.title);
        // Stored choice is used without ?lang= on a fresh tab of the same visitor.
        const second = await context.newPage();
        await second.goto(url('contact.html'));
        await waitLang(second, 'ru');
        assert.equal(await second.title(), dicts.ru.meta.contact.title);
      } finally { await close(); }
      // Owner decision: every new visitor starts in English, whatever the browser language.
      for (const [locale, expected] of [['ru-RU', 'en'], ['de-DE', 'en'], ['kk-KZ', 'en']]) {
        const v = await open(browser, null, { locale });
        try {
          await v.page.goto(url('plans.html'));
          await waitLang(v.page, expected);
        } finally { await v.close(); }
      }
    });

    test(`[${browserName}] AC-05 R-04: a missing dictionary falls back to readable English text and shows a short notice`, async () => {
      const { page, close } = await open(browser, 'index.html', {
        lang: 'kk',
        init: (p) => p.route(/\/content\/i18n\/ru\.json/, (route) => route.fulfill({ status: 404, body: 'missing' }))
      });
      try {
        const notice = page.locator('#i18n-notice');
        assert.equal(await notice.isVisible(), false, 'no notice while everything works');
        await page.click('button[data-lang="ru"]');
        await notice.waitFor({ state: 'visible', timeout: 5000 });
        assert.equal(await notice.innerText(), dicts.en.common.loadError);
        assert.equal(await notice.getAttribute('role'), 'status');
        assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
        assert.equal(await page.locator('h1').innerText(), dicts.en.home.title);
        assert.ok((await page.locator('main').innerText()).length > 100, 'page is not empty');
        // A working language afterwards hides the notice again.
        await switchTo(page, 'kk');
        assert.equal(await notice.isVisible(), false);
      } finally { await close(); }
    });

    test(`[${browserName}] AC-05 NFR-08: without JavaScript every page shows the English HTML text and working navigation`, async () => {
      const { page, close } = await open(browser, null, { javaScriptEnabled: false, viewport: VIEWPORTS.mobile });
      try {
        for (const p of PAGES) {
          const res = await page.goto(url(p.file));
          assert.equal(res.status(), 200);
          assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
          assert.equal(await page.title(), dicts.en.meta[p.page].title);
          assert.equal(await page.locator('h1').innerText(), dicts.en[p.page].title, `${p.file}: English h1`);
          assert.equal(await page.locator('nav a:visible').count(), 6, `${p.file}: all nav links visible without JS`);
          assert.equal(await page.locator('.menu-toggle').isVisible(), false, 'menu button hidden without JS');
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          assert.ok(overflow <= 0, `${p.file}: ${overflow}px horizontal overflow without JS`);
        }
      } finally { await close(); }
    });

    test(`[${browserName}] NFR-08: pages are UTF-8 and Kazakh/Cyrillic letters are rendered intact`, async () => {
      const { page, close } = await open(browser, null);
      try {
        for (const p of PAGES) {
          const res = await page.goto(url(p.file, 'kk'));
          await waitLang(page, 'kk');
          assert.match(res.headers()['content-type'] ?? '', /charset=utf-8/i, `${p.file} Content-Type`);
          assert.equal(await page.evaluate(() => document.characterSet), 'UTF-8');
          const text = await page.locator('body').innerText();
          assert.ok(!text.includes('�'), `${p.file}: replacement character`);
          assert.doesNotMatch(text, /Ã|Ð[\x80-\xBF ]|Ñ[\x80-\xBF ]|Ò|Ó[\x80-\xBF]/, `${p.file}: mojibake`);
        }
        await page.goto(url('index.html', 'kk'));
        await waitLang(page, 'kk');
        assert.equal(await page.locator('.brand span').innerText(), 'Шахар Елнұр');
        const all = [];
        for (const p of ['education.html', 'life.html', 'contact.html']) {
          await page.goto(url(p, 'kk'));
          await waitLang(page, 'kk');
          all.push(await page.locator('body').innerText());
        }
        for (const ch of ['ә', 'ғ', 'қ', 'ң', 'ө', 'ұ', 'ү', 'і']) assert.ok(all.join('').includes(ch), `letter ${ch} rendered`);
        // Each Kazakh letter is drawn with a non-zero width in the page font.
        const widths = await page.evaluate(() => {
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.font = getComputedStyle(document.body).font;
          return Object.fromEntries(['ә', 'ғ', 'қ', 'ң', 'ө', 'ұ', 'ү', 'һ', 'і', 'Ә', 'Ұ']
            .map((c) => [c, ctx.measureText(c).width]));
        });
        for (const [ch, w] of Object.entries(widths)) assert.ok(w > 0, `${ch} width ${w}`);
        const kkBytes = await (await get(new URL('content/i18n/kk.json', BASE))).arrayBuffer();
        assert.doesNotThrow(() => new TextDecoder('utf-8', { fatal: true }).decode(kkBytes), 'kk.json is valid UTF-8');
      } finally { await close(); }
    });

    test(`[${browserName}] AC-06 NFR-01: no horizontal scroll at 320/375/768/1280 px on every page; menu button works below 768 px`, async () => {
      const problems = [];
      for (const [name, viewport] of Object.entries(VIEWPORTS)) {
        const { page, close } = await open(browser, null, { viewport });
        try {
          for (const p of [...PAGES, NOT_FOUND]) {
            for (const lang of LANGS) {
              await page.goto(url(p.file, lang));
              await waitLang(page, lang);
              const m = await page.evaluate(() => ({
                doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                body: document.body.scrollWidth - document.documentElement.clientWidth,
                wide: [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && el.checkVisibility() && !el.closest('.visually-hidden') && !el.classList.contains('skip-link')).slice(0, 3).map((el) => el.tagName + '.' + el.className)
              }));
              if (m.doc > 0 || m.body > 0) problems.push(`${name} ${p.file} ${lang}: overflow ${m.doc}px (${m.wide.join(', ')})`);
            }
          }
          const toggle = page.locator('.menu-toggle');
          await page.goto(url('education.html', 'en'));
          await waitLang(page, 'en');
          const navLink = page.locator('nav a[data-nav="plans"]');
          if (viewport.width < 768) {
            assert.ok(await toggle.isVisible(), `menu button visible at ${viewport.width}`);
            assert.equal(await navLink.isVisible(), false, `nav collapsed at ${viewport.width}`);
            assert.ok(await page.locator('.lang-switch').isVisible(), `language switch visible at ${viewport.width}`);
            await toggle.click();
            assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
            assert.ok(await navLink.isVisible(), 'menu opens the navigation');
            await page.keyboard.press('Escape');
            assert.equal(await toggle.getAttribute('aria-expanded'), 'false', 'Esc closes the menu');
            assert.equal(await navLink.isVisible(), false);
            assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('menu-toggle')), true, 'focus returns to the button');
            await toggle.click();
            await Promise.all([page.waitForNavigation(), navLink.click()]);
            assert.match(page.url(), /plans\.html/);
          } else {
            assert.equal(await toggle.isVisible(), false, `menu button hidden at ${viewport.width}`);
            assert.ok(await navLink.isVisible(), `nav visible at ${viewport.width}`);
          }
        } finally { await close(); }
      }
      assert.deepEqual(problems, []);
    });

    test(`[${browserName}] FR-12 AC-16: unknown URLs return HTTP 404 with the styled, translated 404 page and a link Home`, async () => {
      const { page, close } = await open(browser, null);
      try {
        for (const missing of [NOT_FOUND.file, 'deep/missing/path/', 'assets/js/nope.js', 'docs/requirements.md', 'assets/..%2fdocs%2fcontext.md']) {
          const res = await page.goto(new URL(missing, BASE).href);
          assert.equal(res.status(), 404, `${missing} status`);
          await waitLang(page, 'en'); // browser locale en-US, no ?lang=
          assert.equal(await page.locator('body').getAttribute('data-page'), 'notFound', missing);
          const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
          assert.equal(bg, 'rgb(247, 243, 234)', `${missing}: stylesheet loaded (base href works)`);
          const lang = await page.evaluate(() => document.documentElement.lang);
          assert.equal(await page.locator('h1').innerText(), dicts[lang].notFound.title);
        }
        await page.goto(new URL('deep/missing/path/', BASE).href);
        await switchTo(page, 'ru');
        assert.equal(await page.title(), dicts.ru.meta.notFound.title);
        const home = page.locator('main a[data-i18n="notFound.link"]');
        assert.equal(await home.innerText(), dicts.ru.notFound.link);
        const [res] = await Promise.all([page.waitForNavigation(), home.click()]);
        assert.equal(res.status(), 200);
        assert.equal(new URL(page.url()).pathname, new URL('index.html', BASE).pathname);
      } finally { await close(); }
    });

    test(`[${browserName}] NFR-04 NFR-06: every internal link and asset returns 200, no third-party requests, page weight < 300 KB`, async () => {
      const { page, context, log, close } = await open(browser, null);
      try {
        const targets = new Set();
        const missingTargets = [];
        const origin = new URL(BASE).origin;
        for (const p of [...PAGES, NOT_FOUND]) {
          const sizes = [];
          const onResponse = (r) => sizes.push(r.body().then((b) => b.length, () => 0));
          page.on('response', onResponse);
          await page.goto(url(p.file, 'kk'));
          await waitLang(page, 'kk');
          await page.waitForLoadState('networkidle');
          page.off('response', onResponse);
          const bytes = (await Promise.all(sizes)).reduce((a, b) => a + b, 0);
          assert.ok(bytes < 300 * 1024, `${p.file}: ${bytes} bytes`);
          // Same-page links ("#id", or this page's own URL + "#id") cause no HTTP request when followed:
          // their target element must exist on this page. Every other link and asset is requested below.
          const { refs, samePage } = await page.evaluate(() => {
            const here = new URL(location.href);
            here.hash = '';
            const samePage = [];
            const links = [];
            for (const a of document.querySelectorAll('a[href]')) {
              const u = new URL(a.href);
              const hash = u.hash;
              u.hash = '';
              if (hash.length > 1 && u.href === here.href) {
                const id = decodeURIComponent(hash.slice(1));
                samePage.push({ href: a.getAttribute('href'), found: document.getElementById(id) !== null });
              } else {
                links.push(a.href);
              }
            }
            return {
              samePage,
              refs: [
                ...links,
                ...[...document.querySelectorAll('link[href]')].map((l) => l.href),
                ...[...document.querySelectorAll('script[src], img[src], source[src]')].map((s) => s.src)
              ]
            };
          });
          assert.ok(samePage.length >= 1, `${p.file}: the skip link is checked as a same-page link`);
          for (const s of samePage) if (!s.found) missingTargets.push(`${p.file}: no element for ${s.href}`);
          for (const ref of refs) {
            if (ref.startsWith('data:')) continue;
            const u = new URL(ref);
            if (u.origin === origin) { u.hash = ''; targets.add(u.href); }
          }
        }
        for (const lang of LANGS) targets.add(new URL(`content/i18n/${lang}.json`, BASE).href);
        for (const m of ['assets/js/main.js', 'assets/js/i18n.js', 'assets/js/nav.js', 'assets/js/contact.js']) targets.add(new URL(m, BASE).href);
        const failed = [];
        for (const target of targets) {
          const res = await context.request.get(target);
          if (res.status() !== 200) failed.push(`${res.status()} ${target}`);
        }
        assert.ok(targets.size >= 10, `checked ${targets.size} URLs`);
        console.log(`# [${browserName}] links/assets checked: ${targets.size}`);
        assert.deepEqual(failed, []);
        assert.deepEqual(missingTargets, [], 'same-page links whose target element is missing');
        const thirdParty = log.requests.filter((r) => !r.startsWith('data:') && new URL(r).origin !== origin);
        assert.deepEqual(thirdParty, [], 'no third-party requests');
      } finally { await close(); }
    });

    test(`[${browserName}] AC-13 NFR-05: external links use target=_blank + rel="noopener noreferrer"; GitHub opens github.com/YelnurShh in a new tab`, async () => {
      const { page, context, close } = await open(browser, null);
      try {
        for (const p of [...PAGES, NOT_FOUND]) {
          await page.goto(url(p.file, 'en'));
          await waitLang(page, 'en');
          const ext = await page.evaluate(() => [...document.querySelectorAll('a[href]')]
            .filter((a) => new URL(a.href).origin !== location.origin)
            .map((a) => ({ href: a.href, target: a.target, rel: a.rel })));
          assert.ok(ext.length >= 1, `${p.file} has the GitHub link`);
          for (const a of ext) {
            assert.equal(a.target, '_blank', `${p.file} ${a.href}`);
            assert.ok(a.rel.split(/\s+/).includes('noopener') && a.rel.split(/\s+/).includes('noreferrer'), `${p.file} rel="${a.rel}"`);
          }
        }
        await page.goto(url('contact.html', 'en'));
        await waitLang(page, 'en');
        const link = page.locator('.contact-aside a[href="https://github.com/YelnurShh"]');
        const [popup] = await Promise.all([context.waitForEvent('page'), link.click()]);
        await popup.waitForLoadState();
        assert.equal(popup.url(), 'https://github.com/YelnurShh');
        assert.equal(await popup.evaluate(() => window.opener), null, 'no window.opener (noopener)');
        assert.equal(page.url().includes('contact.html'), true, 'original tab stays');
      } finally { await close(); }
    });

    test(`[${browserName}] AC-12 FR-05: Projects shows the Astana Motors text with no link, logo or screenshot`, async () => {
      const { page, close } = await open(browser, 'projects.html', { lang: 'en' });
      try {
        const card = page.locator('article', { hasText: 'Astana Motors' });
        assert.equal(await card.count(), 1);
        assert.match(await card.innerText(), /receiving requests/);
        assert.equal(await card.locator('a').count(), 0, 'no link in the card');
        assert.equal(await page.locator('main img, main picture, main video, main iframe, main object').count(), 0);
        const companyLinks = await page.locator('a[href*="astana" i]').count();
        assert.equal(companyLinks, 0);
      } finally { await close(); }
    });

    test(`[${browserName}] AC-14 NFR-04: rendered pages in every language show no e-mail, phone number or prize amount`, async () => {
      const { page, close } = await open(browser, null);
      try {
        const hits = [];
        for (const p of [...PAGES, NOT_FOUND]) {
          for (const lang of LANGS) {
            await page.goto(url(p.file, lang));
            await waitLang(page, lang);
            const text = await page.locator('body').innerText();
            if (/[A-Z0-9._%+-]+@[A-Z0-9-]+\.[A-Z]{2,}/i.test(text)) hits.push(`${p.file} ${lang}: e-mail`);
            if (/\+\d[\d\s()-]{8,}\d|\b8[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/.test(text)) hits.push(`${p.file} ${lang}: phone`);
            if (/\d[\d\s.,]*\s?(₸|тг\b|теңге|тенге|tenge|kzt|\$|usd)/i.test(text)) hits.push(`${p.file} ${lang}: amount`);
          }
        }
        assert.deepEqual(hits, []);
      } finally { await close(); }
    });

    for (const lang of LANGS) {
      test(`[${browserName}] AC-10 FR-10 (${lang}): empty and too-short submit show errors in ${lang} next to the fields and open nothing`, async () => {
        const { page, context, close } = await open(browser, 'contact.html', { lang, init: stubWindowOpen });
        try {
          const popups = [];
          context.on('page', (p) => popups.push(p));
          const errors = dicts[lang].form.errors;
          await page.click('#contact-form button[type="submit"]');
          assert.equal(await page.locator('#cf-topic-error').innerText(), errors.topicRequired);
          assert.equal(await page.locator('#cf-message-error').innerText(), errors.messageRequired);
          assert.equal(await page.locator('#cf-name-error').isVisible(), false, 'optional name has no error');
          assert.equal(await page.locator('#cf-topic').getAttribute('aria-invalid'), 'true');
          assert.equal(await page.evaluate(() => document.activeElement?.id), 'cf-topic', 'focus moves to the first invalid field');
          assert.match(await page.locator('#cf-topic').getAttribute('aria-describedby'), /cf-topic-error/);

          await page.fill('#cf-topic', 'ab');
          await page.fill('#cf-message', 'short');
          await page.click('#contact-form button[type="submit"]');
          assert.equal(await page.locator('#cf-topic-error').innerText(), errors.topicTooShort);
          assert.equal(await page.locator('#cf-message-error').innerText(), errors.messageTooShort);
          assert.equal(await page.locator('#form-success').isVisible(), false);
          assert.deepEqual(await page.evaluate(() => window.__opened), [], 'window.open not called');
          assert.equal(popups.length, 0, 'no new tab');
        } finally { await close(); }
      });
    }

    test(`[${browserName}] AC-10 FR-08: too-long values show the right errors, errors clear when fixed and re-translate on language switch`, async () => {
      const { page, close } = await open(browser, 'contact.html', { lang: 'en', init: stubWindowOpen });
      try {
        await page.fill('#cf-name', 'Н'.repeat(61));
        await page.fill('#cf-topic', 'Т'.repeat(101));
        await page.fill('#cf-message', 'М'.repeat(1001));
        await page.click('#contact-form button[type="submit"]');
        assert.equal(await page.locator('#cf-name-error').innerText(), dicts.en.form.errors.nameTooLong);
        assert.equal(await page.locator('#cf-topic-error').innerText(), dicts.en.form.errors.topicTooLong);
        assert.equal(await page.locator('#cf-message-error').innerText(), dicts.en.form.errors.messageTooLong);
        await switchTo(page, 'kk');
        assert.equal(await page.locator('#cf-topic-error').innerText(), dicts.kk.form.errors.topicTooLong, 'error re-translated');
        await switchTo(page, 'ru');
        assert.equal(await page.locator('#cf-message-error').innerText(), dicts.ru.form.errors.messageTooLong);
        await page.fill('#cf-topic', 'Нормальная тема');
        assert.equal(await page.locator('#cf-topic-error').isVisible(), false, 'error disappears while typing a valid value');
        assert.equal(await page.locator('#cf-topic').getAttribute('aria-invalid'), null);
        assert.deepEqual(await page.evaluate(() => window.__opened), []);
      } finally { await close(); }
    });

    test(`[${browserName}] AC-09 AC-11 FR-10 NFR-05: a valid form (Cyrillic, & # < >, <script>) opens one pre-filled GitHub issue URL; nothing is executed`, async () => {
      const { page, context, close } = await open(browser, 'contact.html', { lang: 'kk', init: stubWindowOpen });
      try {
        const dialogs = [];
        page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
        const popups = [];
        context.on('page', (p) => popups.push(p));
        const name = 'Әлия <img src=x onerror=alert(1)>';
        const topic = 'Сұрақ & жауап #1 <b>';
        const message = 'Сәлеметсіз бе! <script>alert("xss")</script> & body=evil #hash ?x=1';
        await page.fill('#cf-name', name);
        await page.fill('#cf-topic', topic);
        await page.fill('#cf-message', message);
        await page.click('#contact-form button[type="submit"]');

        const opened = await page.evaluate(() => window.__opened);
        assert.equal(opened.length, 1, 'window.open called once');
        const [href, target, features] = opened[0];
        assert.equal(target, '_blank');
        assert.match(features, /noopener/);
        const u = new URL(href);
        assert.equal(`${u.origin}${u.pathname}`, ISSUE_URL);
        assert.deepEqual([...u.searchParams.keys()], ['title', 'body']);
        assert.equal(u.searchParams.get('title'), topic);
        assert.equal(u.searchParams.get('body'),
          `${message}\n\n${dicts.kk.form.issueFrom}: ${name}\n\n---\n${dicts.kk.form.issueFooter}`);
        const query = href.slice(href.indexOf('?') + 1);
        for (const ch of ['<', '>', '#', '"', ' ']) assert.ok(!query.includes(ch), `raw ${ch} in URL`);

        assert.ok(await page.locator('#form-success').isVisible(), 'success message shown');
        // window.open cannot report a blocked popup, so the text must not claim that the tab opened (R-11).
        assert.equal(await page.locator('#form-success [data-i18n="contact.success"]').innerText(), dicts.kk.contact.success);
        assert.equal(await page.locator('#issue-link').innerText(), dicts.kk.contact.fallbackLink);
        assert.equal(await page.locator('#issue-link').getAttribute('href'), href, 'fallback link has the same URL');
        assert.equal(await page.locator('#issue-link').getAttribute('rel'), 'noopener noreferrer');
        await page.waitForTimeout(300);
        assert.deepEqual(dialogs, [], 'no alert() executed');
        assert.equal(await page.evaluate(() => document.querySelectorAll('main script, main img').length), 0, 'no markup injected');
        assert.equal(popups.length, 0, 'nothing opened (window.open stubbed)');
      } finally { await close(); }
    });

    test(`[${browserName}] D-05 AC-09: a form sent before the dictionary has loaded (slow host) uses the English labels of the page`, async () => {
      const { page, context, close } = await open(browser, null, { init: stubWindowOpen });
      try {
        // Every dictionary answers only after 6 s, like a very slow free host. Since D-06 a Kazakh page stays hidden
        // while its dictionary loads, but only for 3 s (failsafe); after that the English page is usable and a form
        // can be sent before the dictionary arrives. That is the D-05 case.
        await context.route(/\/content\/i18n\/(kk|ru|en)\.json$/, async (route) => {
          await new Promise((r) => setTimeout(r, 6000));
          await route.continue();
        });
        await page.goto(url('contact.html', 'kk'), { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.documentElement.classList.contains('js')); // main.js has run
        await page.waitForFunction(() => getComputedStyle(document.body).visibility === 'visible', null, { timeout: 5000 });
        assert.equal(await page.evaluate(() => document.documentElement.dataset.i18nState), undefined, 'dictionary still loading');
        await page.fill('#cf-name', 'Әлия');
        await page.fill('#cf-topic', 'Сұрақ');
        await page.fill('#cf-message', 'Сәлеметсіз бе, сайтыңыз туралы сұрағым бар.');
        await page.click('#contact-form button[type="submit"]');
        const opened = await page.evaluate(() => window.__opened);
        assert.equal(opened.length, 1, 'window.open called once');
        assert.equal(new URL(opened[0][0]).searchParams.get('body'),
          `Сәлеметсіз бе, сайтыңыз туралы сұрағым бар.\n\n${dicts.en.form.issueFrom}: Әлия\n\n---\n${dicts.en.form.issueFooter}`);
      } finally { await close(); }
    });

    test(`[${browserName}] D-06 FR-09: a page opened in Kazakh or Russian never shows the English fallback text first; failsafe after 3 s`, async () => {
      const { page, context, close } = await open(browser, null);
      try {
        // Slow dictionary, like a slow host: the English HTML would be visible for 1 s without the fix.
        await context.route(/\/content\/i18n\/(kk|ru)\.json$/, async (route) => {
          await new Promise((r) => setTimeout(r, 1000));
          await route.continue();
        });
        // Sample every frame: is the body visible, and which h1 text is shown?
        await context.addInitScript(() => {
          window.__frames = [];
          const sample = () => {
            if (document.body) {
              window.__frames.push({
                visible: getComputedStyle(document.body).visibility === 'visible',
                h1: document.querySelector('h1')?.textContent ?? ''
              });
            }
            if (!document.documentElement.dataset.i18nState || window.__frames.length < 5) requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        });
        for (const [file, pageName, lang] of [['education.html', 'education', 'kk'], ['contact.html', 'contact', 'ru']]) {
          await page.goto(url(file, lang));
          await waitLang(page, lang);
          const frames = await page.evaluate(() => window.__frames);
          assert.ok(frames.length >= 5, `${file}: frames sampled`);
          const englishShown = frames.filter((f) => f.visible && f.h1 === dicts.en[pageName].title);
          assert.deepEqual(englishShown, [], `${file}?lang=${lang}: English h1 was visible before the ${lang} text`);
          assert.ok(frames.some((f) => !f.visible), `${file}: the page was hidden while the dictionary loaded`);
          assert.equal(await page.evaluate(() => document.documentElement.classList.contains('i18n-pending')), false);
          assert.equal(await page.locator('h1').innerText(), dicts[lang][pageName].title);
        }
        // English needs no dictionary wait: nothing is hidden.
        await page.goto(url('life.html', 'en'));
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains('i18n-pending')), false);
      } finally { await close(); }
      // Failsafe: if the language scripts never run, the page is shown after 3 s.
      const v = await open(browser, null);
      try {
        await v.context.route(/\/assets\/js\/main\.js$/, (route) => route.abort());
        await v.page.goto(url('plans.html', 'kk'));
        assert.equal(await v.page.evaluate(() => getComputedStyle(document.body).visibility), 'hidden', 'hidden at first');
        await v.page.waitForFunction(() => getComputedStyle(document.body).visibility === 'visible', null, { timeout: 5000 });
        assert.equal(await v.page.locator('h1').innerText(), dicts.en.plans.title, 'English fallback text is shown');
      } finally { await v.close(); }
    });

    test(`[${browserName}] AC-07 NFR-03: first Tab stop is the skip link, it moves focus to main, every control is reachable and focus is always visible`, async () => {
      const { page, close } = await open(browser, null);
      try {
        for (const p of [...PAGES, NOT_FOUND]) {
          await page.goto(url(p.file, 'en'));
          await waitLang(page, 'en');
          await page.keyboard.press('Tab');
          const first = await page.evaluate(() => ({ cls: document.activeElement.className, text: document.activeElement.textContent }));
          assert.equal(first.cls, 'skip-link', `${p.file}: first Tab stop`);
          assert.equal(first.text, 'Skip to content');
          await page.waitForTimeout(250);
          const box = await page.locator('.skip-link').boundingBox();
          assert.ok(box && box.y >= 0 && box.height > 10, `${p.file}: skip link visible when focused`);

          // Walk the whole Tab order. For every stop the focused style is read while it has focus and the unfocused
          // style right after Tab has moved on; the focus outline must be new (not there without focus), at least
          // 2px wide and have a contrast of at least 3:1 against the colour behind it (WCAG 1.4.11, review R-03/R-10).
          const seen = [];
          const focused = {};
          const invisible = [];
          let prev = null;
          for (let i = 0; i < 60; i++) {
            const step = await page.evaluate(focusStep, prev);
            if (prev !== null) {
              const f = focused[prev];
              const u = step.prev;
              const changed = f.outline !== u.outline;
              if (!f.hasOutline || !changed || f.ratio < 3) {
                invisible.push(`${f.label}: outline "${f.outline}" (unfocused "${u.outline}") on ${f.behind} = ${f.ratio.toFixed(2)}:1`);
              }
            }
            const info = step.active;
            if (!info || seen.includes(info.id)) break;
            seen.push(info.id);
            focused[info.id] = info;
            prev = info.id;
            await page.keyboard.press('Tab');
          }
          assert.ok(seen.length >= 10, `${p.file}: ${seen.length} Tab stops checked`);
          assert.deepEqual(invisible, [], `${p.file}: focus indicator missing, unchanged or below 3:1`);
          const unreachable = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])')]
            .filter((el) => el.checkVisibility() && !el.disabled && !el.dataset.e2eTab)
            .map((el) => `${el.tagName} ${el.textContent.trim().slice(0, 30)}`));
          assert.deepEqual(unreachable, [], `${p.file}: not reachable by Tab`);

          // Skip link moves focus into <main>.
          await page.goto(url(p.file, 'en'));
          await waitLang(page, 'en');
          const leaves = await page.evaluate(() => {
            const target = new URL(document.querySelector('.skip-link').href);
            return target.pathname === location.pathname ? null : target.href;
          });
          assert.equal(leaves, null, `${p.file}: skip link must stay on this page, but it resolves to ${leaves}`);
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          assert.equal(await page.evaluate(() => document.activeElement?.id), 'main', `${p.file}: skip link target focused`);
          assert.match(page.url(), /#main$/);
          await page.keyboard.press('Tab');
          // The next stop is the first focusable element after the start of <main> (in main or, if main has none, the footer).
          const after = await page.evaluate(() => {
            const main = document.getElementById('main');
            const el = document.activeElement;
            return el !== main && !el.closest('header') && !!(main.compareDocumentPosition(el) & (Node.DOCUMENT_POSITION_FOLLOWING | Node.DOCUMENT_POSITION_CONTAINED_BY));
          });
          assert.equal(after, true, `${p.file}: Tab after the skip link continues after the header`);
        }
        // The language switch and the form are usable with the keyboard only.
        await page.goto(url('contact.html', 'en'));
        await waitLang(page, 'en');
        await page.focus('button[data-lang="ru"]');
        await page.keyboard.press('Enter');
        await waitLang(page, 'ru');
      } finally { await close(); }
    });

    test(`[${browserName}] AC-08 NFR-03: one h1, heading order, alt text, labelled controls, landmarks and lang on every page and language`, async () => {
      const { page, close } = await open(browser, null);
      try {
        const problems = [];
        for (const p of [...PAGES, NOT_FOUND]) {
          for (const lang of LANGS) {
            await page.goto(url(p.file, lang));
            await waitLang(page, lang);
            const r = await page.evaluate(() => {
              const out = [];
              const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => h.checkVisibility());
              const levels = headings.map((h) => Number(h.tagName[1]));
              if (levels.filter((l) => l === 1).length !== 1) out.push(`h1 count ${levels.filter((l) => l === 1).length}`);
              if (levels[0] !== 1) out.push('first heading is not h1');
              levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) out.push(`heading jumps h${levels[i - 1]} -> h${l}`); });
              headings.forEach((h) => { if (!h.textContent.trim()) out.push(`empty ${h.tagName}`); });
              document.querySelectorAll('img').forEach((img) => { if (!img.hasAttribute('alt')) out.push(`img without alt ${img.src}`); });
              document.querySelectorAll('svg').forEach((svg) => {
                if (svg.getAttribute('aria-hidden') !== 'true' && !svg.getAttribute('aria-label') && !svg.querySelector('title')) out.push('svg without name');
              });
              document.querySelectorAll('input, textarea, select').forEach((c) => {
                if (c.type === 'hidden') return;
                const named = c.labels?.length || c.getAttribute('aria-label') || c.getAttribute('aria-labelledby');
                if (!named) out.push(`control without label #${c.id}`);
              });
              document.querySelectorAll('a[href], button').forEach((el) => {
                const name = (el.getAttribute('aria-label') || el.textContent).trim();
                if (!name) out.push(`unnamed ${el.tagName}`);
              });
              document.querySelectorAll('[aria-labelledby]').forEach((el) => {
                el.getAttribute('aria-labelledby').split(/\s+/).forEach((id) => { if (!document.getElementById(id)) out.push(`aria-labelledby -> missing #${id}`); });
              });
              document.querySelectorAll('[aria-describedby]').forEach((el) => {
                el.getAttribute('aria-describedby').split(/\s+/).forEach((id) => { if (!document.getElementById(id)) out.push(`aria-describedby -> missing #${id}`); });
              });
              const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
              const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
              if (dup.length) out.push(`duplicate ids ${dup}`);
              const count = (s) => document.querySelectorAll(s).length;
              if (count('main') !== 1) out.push(`main count ${count('main')}`);
              if (count('main aside')) out.push('complementary landmark (<aside>) nested in <main>');
              if (count('body > header, header.site-header') < 1) out.push('no banner header');
              if (count('nav[aria-label]') < 1) out.push('no labelled nav');
              if (count('body > footer, footer.site-footer') < 1) out.push('no footer');
              if (!document.documentElement.lang) out.push('no html lang');
              if (!document.title.trim()) out.push('empty title');
              const toggle = document.querySelector('.menu-toggle');
              if (toggle && !document.getElementById(toggle.getAttribute('aria-controls'))) out.push('menu aria-controls broken');
              return out;
            });
            if (p.page === 'contact') {
              const roles = await page.getByRole('textbox').count();
              if (roles !== 3) problems.push(`${p.file} ${lang}: ${roles} named textboxes`);
              for (const label of [dicts[lang].contact.topicLabel, dicts[lang].contact.messageLabel]) {
                if ((await page.getByLabel(label, { exact: true }).count()) !== 1) problems.push(`${p.file} ${lang}: label "${label}" not linked`);
              }
            }
            for (const landmark of ['banner', 'navigation', 'main', 'contentinfo']) {
              if ((await page.getByRole(landmark).count()) < 1) problems.push(`${p.file} ${lang}: no ${landmark} landmark`);
            }
            problems.push(...r.map((x) => `${p.file} ${lang}: ${x}`));
          }
        }
        assert.deepEqual(problems, []);
      } finally { await close(); }
    });

    test(`[${browserName}] AC-08 NFR-03: text colour contrast is at least 4.5:1 (3:1 for large text), computed from styles`, async () => {
      const { page, close } = await open(browser, null);
      try {
        const failures = [];
        let checked = 0;
        for (const p of [...PAGES, NOT_FOUND]) {
          await page.goto(url(p.file, 'en'));
          await waitLang(page, 'en');
          if (p.page === 'contact') await page.click('#contact-form button[type="submit"]'); // show error texts too
          await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
          const r = await page.evaluate(contrastAudit);
          checked += r.checked;
          failures.push(...r.failures.map((f) => `${p.file}: ${f}`));
        }
        // The skip link when it is shown.
        await page.goto(url('index.html', 'en'));
        await waitLang(page, 'en');
        await page.keyboard.press('Tab');
        const skip = await page.evaluate(contrastAudit, '.skip-link');
        checked += skip.checked;
        failures.push(...skip.failures.map((f) => `skip link: ${f}`));
        console.log(`# [${browserName}] contrast: ${checked} text elements checked`);
        assert.ok(checked > 100, `checked ${checked}`);
        assert.deepEqual(failures, []);
      } finally { await close(); }
    });

    test(`[${browserName}] NFR-05 NFR-08: no console errors, page errors or CSP violations on any page in any language`, async () => {
      const { page, log, close } = await open(browser, null);
      try {
        for (const vp of [VIEWPORTS.desktop, VIEWPORTS.mobile]) {
          await page.setViewportSize(vp);
          for (const p of PAGES) {
            for (const lang of LANGS) {
              await page.goto(url(p.file, lang));
              await waitLang(page, lang);
            }
          }
        }
        await page.goto(url('contact.html', 'ru'));
        await waitLang(page, 'ru');
        await page.click('#contact-form button[type="submit"]');
        await page.goto(url(NOT_FOUND.file, 'en'));
        await waitLang(page, 'en');
        // The only accepted message is the 404 status of the 404 document itself.
        const errors = log.errors.filter((e) => !(e.includes('404') && e.includes(NOT_FOUND.file)));
        assert.deepEqual(errors, []);
      } finally { await close(); }
    });

    test(`[${browserName}] AC-15 NFR-05: http:// is redirected to https:// (deployed host only)`, async (t) => {
      const base = new URL(BASE);
      if (base.protocol !== 'https:') {
        t.skip('BASE_URL is local http; run with BASE_URL=https://<host>/ to check the redirect');
        return;
      }
      const ctx = await browser.newContext();
      const cookies = hostCookies.get(browser) ?? [];
      if (cookies.length) await ctx.addCookies(cookies.map((c) => ({ ...c, secure: false })));
      try {
        const res = await ctx.request.get(`http://${base.host}${base.pathname}`, { maxRedirects: 0 });
        assert.ok([301, 302, 307, 308].includes(res.status()), `status ${res.status()}`);
        assert.match(res.headers().location ?? '', /^https:\/\//);
      } finally { await ctx.close(); }
    });

    test(`[${browserName}] AC-03 AC-06 evidence: desktop (1280) and mobile (375) screenshots of every page in every language`, async () => {
      let count = 0;
      for (const [name, viewport] of [['desktop', VIEWPORTS.desktop], ['mobile', VIEWPORTS.mobile]]) {
        const { page, close } = await open(browser, null, { viewport });
        try {
          for (const p of [...PAGES, NOT_FOUND]) {
            for (const lang of LANGS) {
              await page.goto(url(p.file, lang));
              await waitLang(page, lang);
              await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
              const file = path.join(SHOT_DIR, `${browserName}-${p.page}-${lang}-${name}.png`);
              await page.screenshot({ path: file, fullPage: true });
              count++;
            }
          }
          // Mobile menu open, as evidence for AC-06.
          if (name === 'mobile') {
            await page.goto(url('index.html', 'kk'));
            await waitLang(page, 'kk');
            await page.click('.menu-toggle');
            await page.screenshot({ path: path.join(SHOT_DIR, `${browserName}-home-kk-mobile-menu-open.png`) });
            count++;
          }
        } finally { await close(); }
      }
      assert.equal(count, 2 * 7 * 3 + 1);
    });
  });
}

// ---------------------------------------------------------------------------
// In-page helpers (serialised into the browser)
// ---------------------------------------------------------------------------

/**
 * Runs in the page during the Tab walk. Returns the focused style of the active element (tagged with
 * data-e2e-tab) and the current, unfocused style of the element that had focus before (`prevId`).
 * The outline colour is compared with what is behind the outline: the element's own background when the outline is
 * drawn inside it (negative offset), otherwise the background of its parent.
 */
function focusStep(prevId) {
  document.getAnimations().forEach((a) => a.finish()); // no half-finished transitions
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const parse = (css) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1
  });
  const lum = ({ r, g, b }) => {
    const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const background = (el) => {
    const layers = [];
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 1) break;
    }
    return layers.reverse().reduce((acc, layer) => over(layer, acc), { r: 255, g: 255, b: 255, a: 1 });
  };
  const hex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const outlineOf = (el) => {
    const cs = getComputedStyle(el);
    const has = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
    return { cs, has, text: has ? `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} ${cs.outlineOffset}` : 'none' };
  };

  let prev = null;
  if (prevId !== null) {
    const el = document.querySelector(`[data-e2e-tab="${prevId}"]`);
    prev = { outline: el ? outlineOf(el).text : 'missing' };
  }
  const el = document.activeElement;
  if (!el || el === document.body) return { prev, active: null };
  if (!el.dataset.e2eTab) el.dataset.e2eTab = String(document.querySelectorAll('[data-e2e-tab]').length);
  const o = outlineOf(el);
  const behindEl = parseFloat(o.cs.outlineOffset) < 0 ? el : el.parentElement;
  const behind = background(behindEl);
  const ring = over(parse(o.cs.outlineColor), behind);
  const [l1, l2] = [lum(ring), lum(behind)].sort((a, b) => b - a);
  return {
    prev,
    active: {
      id: el.dataset.e2eTab,
      label: `${el.tagName} ${el.textContent.trim().slice(0, 30)}`,
      outline: o.text,
      hasOutline: o.has && parseFloat(o.cs.outlineWidth) >= 2,
      behind: hex(behind),
      ratio: (l1 + 0.05) / (l2 + 0.05)
    }
  };
}

function stubWindowOpen(page) {
  return page.addInitScript(() => {
    window.__opened = [];
    window.open = (...args) => { window.__opened.push(args); return null; };
  });
}

/** Runs in the page: checks the contrast of every visible element with its own text. */
function contrastAudit(scope) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const parse = (css) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1
  });
  const lum = ({ r, g, b }) => {
    const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const background = (el) => {
    const layers = [];
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const cs = getComputedStyle(node);
      let c = parse(cs.backgroundColor);
      if (c.a === 0 && cs.backgroundImage.includes('gradient')) {
        const m = cs.backgroundImage.match(/(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8})/i);
        if (m) c = parse(m[1]);
      }
      if (c.a > 0) layers.push(c);
      if (c.a >= 1) break;
    }
    return layers.reverse().reduce((acc, layer) => over(layer, acc), { r: 255, g: 255, b: 255, a: 1 });
  };
  const hex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const root = scope ? [...document.querySelectorAll(scope)] : [...document.body.querySelectorAll('*')];
  const failures = [];
  let checked = 0;
  for (const el of root) {
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!ownText || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue; // visually-hidden text
    if (!scope && el.classList.contains('skip-link')) continue; // off-screen until focused, checked separately
    const cs = getComputedStyle(el);
    const bg = background(el);
    const fg = over(parse(cs.color), bg);
    const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    checked++;
    if (ratio < need) failures.push(`${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 30)}" ${hex(fg)} on ${hex(bg)} = ${ratio.toFixed(2)} < ${need}`);
  }
  return { checked, failures };
}
