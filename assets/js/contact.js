// Contact form: validates input and opens a pre-filled GitHub issue.
// Nothing is stored or sent by this site. User input is only URL-encoded, never inserted as HTML.
import { t, CHANGE_EVENT } from './i18n.js';

export const ISSUE_URL = 'https://github.com/YelnurShh/se-website/issues/new';
export const LIMITS = Object.freeze({
  name: Object.freeze({ min: 0, max: 60 }),
  topic: Object.freeze({ min: 3, max: 100 }),
  message: Object.freeze({ min: 10, max: 1000 })
});
/**
 * Issue labels used while no dictionary is loaded yet (slow host) or at all. The HTML fallback text of the
 * site is English, so these are the English dictionary values (a unit test keeps them equal to en.json). D-05.
 */
export const FALLBACK_LABELS = Object.freeze({
  from: 'From',
  footer: 'Prepared with the contact form on the website.'
});
export const MAX_TITLE_LENGTH = 100;
export const MAX_BODY_LENGTH = 1200;
export const MAX_URL_LENGTH = 7500;
const FIELDS = ['name', 'topic', 'message'];

/** Length in characters (code points), so emoji and Kazakh letters count as one. */
export function charCount(value) {
  return Array.from(String(value ?? '')).length;
}

/** Trims, unifies line breaks and replaces lone surrogates (which encodeURIComponent cannot encode). */
export function normalizeInput(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '�')
    .trim();
}

/** Cuts a string to at most max characters (code points), adding "…" when it was cut. */
export function truncate(value, max) {
  const chars = Array.from(String(value ?? ''));
  if (chars.length <= max) return chars.join('');
  if (max <= 1) return chars.slice(0, Math.max(0, max)).join('');
  return chars.slice(0, max - 1).join('').trimEnd() + '…';
}

/**
 * Validates the form values. Returns { valid, values, errors } where errors maps a field name
 * to an i18n key (for example "form.errors.topicRequired").
 */
export function validateContact(input = {}) {
  const values = {
    name: normalizeInput(input.name),
    topic: normalizeInput(input.topic).replace(/\s+/g, ' '),
    message: normalizeInput(input.message)
  };
  const errors = {};

  if (charCount(values.name) > LIMITS.name.max) errors.name = 'form.errors.nameTooLong';

  const topicLength = charCount(values.topic);
  if (topicLength === 0) errors.topic = 'form.errors.topicRequired';
  else if (topicLength < LIMITS.topic.min) errors.topic = 'form.errors.topicTooShort';
  else if (topicLength > LIMITS.topic.max) errors.topic = 'form.errors.topicTooLong';

  const messageLength = charCount(values.message);
  if (messageLength === 0) errors.message = 'form.errors.messageRequired';
  else if (messageLength < LIMITS.message.min) errors.message = 'form.errors.messageTooShort';
  else if (messageLength > LIMITS.message.max) errors.message = 'form.errors.messageTooLong';

  return { valid: Object.keys(errors).length === 0, values, errors };
}

/** Builds the Markdown body of the issue. */
export function buildIssueBody({ name = '', message = '' } = {}, labels = {}) {
  const from = labels.from || 'From';
  const footer = labels.footer || 'Prepared with the contact form on the website.';
  const parts = [normalizeInput(message)];
  const cleanName = normalizeInput(name);
  if (cleanName) parts.push(`${from}: ${cleanName}`);
  parts.push(`---\n${footer}`);
  return parts.join('\n\n');
}

/**
 * Returns the GitHub "new issue" URL with the title and body URL-encoded and length-limited
 * (title ≤ MAX_TITLE_LENGTH, body ≤ MAX_BODY_LENGTH characters, whole URL ≤ maxUrlLength).
 */
export function buildIssueUrl(values = {}, { labels = {}, base = ISSUE_URL, maxUrlLength = MAX_URL_LENGTH } = {}) {
  const title = truncate(normalizeInput(values.topic).replace(/\s+/g, ' '), MAX_TITLE_LENGTH);
  let body = truncate(buildIssueBody(values, labels), MAX_BODY_LENGTH);
  const make = () => `${base}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;

  let url = make();
  while (url.length > maxUrlLength && charCount(body) > 1) {
    // Non-Latin text grows up to 6x when encoded, so shrink the body until the URL fits.
    body = truncate(body, Math.max(1, Math.floor(charCount(body) * 0.9)));
    url = make();
  }
  return url;
}

// ---------------------------------------------------------------------------
// DOM wiring
// ---------------------------------------------------------------------------

export function initContact(form, { openWindow = (url) => window.open(url, '_blank', 'noopener,noreferrer') } = {}) {
  const doc = form.ownerDocument;
  const control = (field) => form.elements.namedItem(field);
  const errorBox = (field) => doc.getElementById(`cf-${field}-error`);
  const success = doc.getElementById('form-success');
  const issueLink = doc.getElementById('issue-link');

  const translateError = (field, key) =>
    t(key) ?? doc.getElementById(`cf-${field}-hint`)?.textContent ?? '';

  const showError = (field, key) => {
    const input = control(field);
    const box = errorBox(field);
    if (!input || !box) return;
    if (key) {
      box.dataset.i18n = key; // lets i18n.js re-translate it when the language changes
      box.textContent = translateError(field, key);
      box.hidden = false;
      input.setAttribute('aria-invalid', 'true');
    } else {
      delete box.dataset.i18n;
      box.textContent = '';
      box.hidden = true;
      input.removeAttribute('aria-invalid');
    }
  };

  const readValues = () => Object.fromEntries(FIELDS.map((f) => [f, control(f)?.value ?? '']));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { valid, values, errors } = validateContact(readValues());
    FIELDS.forEach((field) => showError(field, errors[field]));

    if (!valid) {
      if (success) success.hidden = true;
      control(FIELDS.find((f) => errors[f]))?.focus();
      return;
    }

    const url = buildIssueUrl(values, {
      labels: {
        from: t('form.issueFrom') ?? FALLBACK_LABELS.from,
        footer: t('form.issueFooter') ?? FALLBACK_LABELS.footer
      }
    });
    if (issueLink) issueLink.setAttribute('href', url);
    if (success) success.hidden = false;
    openWindow(url);
  });

  // Re-check a field while the visitor fixes it.
  form.addEventListener('input', (event) => {
    const field = event.target?.name;
    if (!FIELDS.includes(field) || errorBox(field)?.hidden !== false) return;
    showError(field, validateContact(readValues()).errors[field]);
  });

  // Error texts carry data-i18n, so i18n.js updates them; this covers the hint fallback case.
  doc.addEventListener(CHANGE_EVENT, () => {
    FIELDS.forEach((field) => {
      const box = errorBox(field);
      if (box && !box.hidden && box.dataset.i18n) box.textContent = translateError(field, box.dataset.i18n);
    });
  });
}
