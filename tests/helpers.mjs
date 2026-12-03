// Shared helpers for the unit tests (Node built-in runner, no dependencies).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const LANGS = ['kk', 'ru', 'en'];
export const HTML_FILES = [
  'index.html', 'education.html', 'life.html', 'projects.html', 'plans.html', 'contact.html', '404.html'
];

export const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
export const dict = (lang) => JSON.parse(read(`content/i18n/${lang}.json`));

/** All dotted leaf keys of a nested dictionary. */
export function leafKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    v !== null && typeof v === 'object' ? leafKeys(v, `${prefix}${k}.`) : [`${prefix}${k}`]
  );
}

// ---------------------------------------------------------------------------
// A very small fake DOM, just enough for applyTranslations / setLanguage.
// ---------------------------------------------------------------------------

export class FakeElement {
  constructor(tag, { dataset = {}, attrs = {}, text = '', id } = {}) {
    this.tagName = tag.toUpperCase();
    this.dataset = { ...dataset };
    this.attrs = { ...attrs };
    this.textContent = text;
    this.id = id;
    this.hidden = attrs.hidden !== undefined;
    this.listeners = {};
    this.target = attrs.target ?? '';
  }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  getAttribute(name) { return this.attrs[name] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
}

export function fakeDocument({ page = 'home', elements = [] } = {}) {
  const events = [];
  const meta = new FakeElement('meta', { attrs: { name: 'description', content: 'old' } });
  const all = [...elements, meta];
  const matches = (el, selector) => {
    switch (selector) {
      case '[data-i18n]': return el.dataset.i18n !== undefined;
      case '[data-i18n-attr]': return el.dataset.i18nAttr !== undefined;
      case 'button[data-lang]': return el.tagName === 'BUTTON' && el.dataset.lang !== undefined;
      case 'a[href]': return el.tagName === 'A' && el.attrs.href !== undefined;
      case 'meta[name="description"]': return el === meta;
      default: throw new Error(`fake DOM does not support selector ${selector}`);
    }
  };
  return {
    documentElement: { lang: 'kk', dataset: {} },
    body: { dataset: { page } },
    title: 'old title',
    meta,
    events,
    querySelectorAll: (s) => all.filter((el) => matches(el, s)),
    querySelector: (s) => all.find((el) => matches(el, s)) ?? null,
    getElementById: (id) => all.find((el) => el.id === id) ?? null,
    dispatchEvent: (event) => { events.push(event); return true; }
  };
}
