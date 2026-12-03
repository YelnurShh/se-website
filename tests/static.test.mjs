// Static checks of the release files (AC-14, AC-15, FR-07, NFR-04, NFR-05, NFR-06, AC-12, AC-13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT, HTML_FILES, LANGS, read } from './helpers.mjs';

/** Files that are uploaded to the host (see README "Deploy"). */
function releaseFiles() {
  const out = [...HTML_FILES, '.htaccess'];
  const walk = (dir) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      const rel = join(dir, name);
      if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
      else out.push(rel);
    }
  };
  walk('assets');
  walk('content');
  return out.map((f) => relative(ROOT, join(ROOT, f)));
}

/** Text without SVG path data and data: URIs, which are full of harmless digits. */
function visibleText(file) {
  return read(file)
    .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/url\("data:[^"]*"\)/g, ' ')
    .replace(/\sd="[^"]*"/g, ' ');
}

test('AC-14 NFR-04: release files contain no e-mail address, phone number or prize amount', () => {
  const email = /[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
  const phone = /(\+\s?7|\b8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b|\+\d[\d\s()-]{8,}\d/;
  const money = /\d[\d\s.,]*\s?(₸|тг\b|теңге|тенге|tenge|kzt|usd|\$|руб|€)|(₸|\$|kzt|usd)\s?\d/i;
  const files = releaseFiles();
  assert.ok(files.length >= 14, `scanned ${files.length} files`);
  const hits = [];
  for (const file of files) {
    const text = visibleText(file);
    for (const [name, re] of Object.entries({ email, phone, money })) {
      const m = text.match(re);
      if (m) hits.push(`${file}: ${name} "${m[0]}"`);
    }
  }
  assert.deepEqual(hits, []);
});

test('FR-07 NFR-02: header, navigation, language switcher and footer markup are identical on all pages', () => {
  const part = (html, re) => html.match(re)?.[0];
  const base = read('index.html');
  const header = part(base, /<header class="site-header">[\s\S]*?<\/header>/);
  const footer = part(base, /<footer class="site-footer">[\s\S]*?<\/footer>/);
  assert.ok(header && footer);
  for (const page of ['index', 'education', 'life', 'projects', 'plans', 'contact']) {
    assert.ok(header.includes(`href="${page}.html"`), `nav links to ${page}.html`);
  }
  for (const file of HTML_FILES) {
    // 404.html is served at any URL, so its local links are root-absolute ("/index.html"); that rule is checked
    // in the AC-15 test. Here only the leading "/" is ignored for 404.html, everything else must be identical.
    const raw = read(file);
    const html = file === '404.html' ? raw.replace(/(href|src)="\/(?!\/)/g, '$1="') : raw;
    assert.equal(part(html, /<header class="site-header">[\s\S]*?<\/header>/), header, `${file} header`);
    assert.equal(part(html, /<footer class="site-footer">[\s\S]*?<\/footer>/), footer, `${file} footer`);
    assert.match(html, /<a class="skip-link" href="#main"/, `${file} skip link`);
    assert.match(html, /<main id="main"/, `${file} main`);
  }
});

test('NFR-05 NFR-04: every page has the CSP meta tag, UTF-8 charset first, no inline scripts/styles or third-party URLs', () => {
  for (const file of HTML_FILES) {
    const html = read(file);
    const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
    assert.match(head.trim(), /^<meta charset="utf-8">/, `${file}: charset is the first tag`);
    const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
    assert.ok(csp, `${file}: CSP meta`);
    assert.match(csp, /script-src 'self'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/, `${file}: CSP is strict`);
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/, `${file}: inline <script>`);
    assert.doesNotMatch(html, /\sstyle="|<style/, `${file}: inline style`);
    assert.doesNotMatch(html, /\son[a-z]+="/i, `${file}: inline event handler`);
    const urls = [...html.matchAll(/(?:href|src)="(https?:[^"]+)"/g)].map((m) => m[1]);
    for (const url of urls) assert.match(url, /^https:\/\/github\.com\/YelnurShh(\/|$)/, `${file}: third-party URL ${url}`);
  }
  for (const file of releaseFiles().filter((f) => /\.(css|js)$/.test(f))) {
    assert.doesNotMatch(read(file), /https?:\/\/(?!github\.com\/YelnurShh|www\.w3\.org\/2000\/svg)/, `${file}: external URL`);
  }
});

test('AC-13 NFR-05: every target="_blank" link has rel="noopener noreferrer" and GitHub links point to YelnurShh', () => {
  for (const file of HTML_FILES) {
    const html = read(file);
    const anchors = [...html.matchAll(/<a\s[^>]*>/g)].map((m) => m[0]);
    for (const a of anchors) {
      const href = a.match(/href="([^"]*)"/)?.[1] ?? '';
      if (/^https?:/.test(href)) {
        assert.match(a, /target="_blank"/, `${file}: ${a}`);
        const rel = a.match(/rel="([^"]*)"/)?.[1]?.split(/\s+/) ?? [];
        assert.ok(rel.includes('noopener') && rel.includes('noreferrer'), `${file}: rel on ${a}`);
      }
    }
  }
  assert.match(read('contact.html'), /href="https:\/\/github\.com\/YelnurShh" target="_blank" rel="noopener noreferrer"/);
});

test('AC-12 FR-05: Projects mentions Astana Motors with no link, logo, image or screenshot', () => {
  const html = read('projects.html');
  assert.match(html, /Astana Motors/);
  assert.doesNotMatch(html, /<img|<picture|<video|<iframe/i);
  assert.doesNotMatch(html, /href="[^"]*astana/i);
  for (const lang of LANGS) {
    const text = read(`content/i18n/${lang}.json`);
    assert.doesNotMatch(text, /https?:\/\/[^"]*astana|astana-?motors\.kz/i, `${lang}.json has no company link`);
  }
});

test('AC-15 AC-16 NFR-05: .htaccess forces HTTPS, uses 404.html and blocks development files', () => {
  const ht = read('.htaccess');
  assert.match(ht, /RewriteCond %\{HTTPS\} !=on/);
  assert.match(ht, /RewriteRule \^ https:\/\/%\{HTTP_HOST\}%\{REQUEST_URI\} \[L,R=301\]/);
  assert.match(ht, /ErrorDocument 404 \/404\.html/);
  assert.match(ht, /AddDefaultCharset UTF-8/);
  assert.match(ht, /RewriteRule \^\(docs\|tests\|scripts\|node_modules\)/);
  // 404.html is served at any URL, so every local URL in it must be root-absolute ("/assets/…", "/index.html").
  // Same-document fragments ("#main") and URLs with a scheme (https:, data:) are skipped; "//host" is not allowed.
  const notFound = read('404.html');
  assert.doesNotMatch(notFound, /<base[\s>]/i, '404.html: no <base> element (it would change what "#main" resolves to)');
  const urls = [...notFound.matchAll(/\s(?:href|src|srcset|action|formaction|poster|data)\s*=\s*(["'])(.*?)\1/gi)].map((m) => m[2]);
  const local = urls.filter((u) => !u.startsWith('#') && !/^[a-z][a-z0-9+.-]*:/i.test(u));
  assert.ok(local.length >= 10, `404.html: found ${local.length} local URLs`);
  const notRootAbsolute = local.filter((u) => !/^\/(?!\/)/.test(u));
  assert.deepEqual(notRootAbsolute, [], '404.html: local URLs that are not root-absolute');
  const missing = local.filter((u) => !existsSync(join(ROOT, u.replace(/[?#].*$/, ''))));
  assert.deepEqual(missing, [], '404.html: root-absolute URLs that point to no file');
  assert.match(notFound, /href="\/index.html" data-i18n="notFound.link"/);
});

test('NFR-06: page weight (HTML + CSS + JS + one dictionary) stays under 300 KB per page', () => {
  const size = (f) => statSync(join(ROOT, f)).size;
  const shared = size('assets/css/style.css') + ['main.js', 'i18n.js', 'nav.js', 'contact.js']
    .reduce((s, f) => s + size(`assets/js/${f}`), 0);
  const biggestDict = Math.max(...LANGS.map((l) => size(`content/i18n/${l}.json`)));
  for (const file of HTML_FILES) {
    const total = size(file) + shared + biggestDict;
    assert.ok(total < 300 * 1024, `${file}: ${total} bytes`);
  }
});

test('NFR-05 R-06 R-08: .htaccess sends HSTS also behind a TLS proxy and makes browsers revalidate HTML, CSS and JS', () => {
  const ht = read('.htaccess');
  const hsts = ht.match(/^\s*Header always set Strict-Transport-Security .*$/m)?.[0] ?? '';
  assert.match(hsts, /max-age=\d+/, 'HSTS header present');
  assert.match(hsts, /%\{HTTP:X-Forwarded-Proto\} == 'https'/, 'HSTS also when TLS ends at a proxy');
  assert.doesNotMatch(hsts, /env=HTTPS/, 'HSTS not limited to Apache\'s own HTTPS variable');
  // CSS and JS have no ?v= version, so they must be revalidated like the HTML that uses them.
  const noCache = ht.match(/<FilesMatch "([^"]+)">\s*Header set Cache-Control "no-cache"/)?.[1];
  assert.ok(noCache, 'a FilesMatch block sets Cache-Control: no-cache');
  const re = new RegExp(noCache);
  for (const f of ['index.html', '404.html', 'style.css', 'main.js', 'i18n.js']) assert.match(f, re, `${f} is no-cache`);
  for (const type of ['text/css', 'text/javascript', 'application/javascript']) {
    assert.match(ht, new RegExp(`ExpiresByType ${type} "access plus 0 seconds"`), `${type} not cached for days`);
  }
});

test('NFR-03 R-13: name field has an autocomplete purpose, no <aside> is nested in <main>, the error sign is not read aloud', () => {
  assert.match(read('contact.html'), /<input id="cf-name"[^>]*\sautocomplete="nickname"/);
  for (const file of HTML_FILES) {
    const main = read(file).match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
    assert.doesNotMatch(main, /<aside[\s>]/, `${file}: <aside> inside <main>`);
  }
  const rule = read('assets/css/style.css').match(/\.field-error::before\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /content:\s*"[^"]*"\s*\/\s*""/, '.field-error::before has empty alternative text');
});
